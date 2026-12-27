import { test } from 'node:test';
import assert from 'node:assert/strict';

const { sospeso, trasmetti, applica, nonSerializzabili } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

/** Promessa comandata a mano: nessun orologio nelle prove. */
function comandata() {
  const c = {};
  c.promise = new Promise((resolve, reject) => Object.assign(c, { resolve, reject }));
  return c;
}

const raccogli = async (pagina) => {
  const blocchi = [];
  for await (const blocco of trasmetti(pagina)) blocchi.push(blocco);
  return blocchi;
};
const componi = (blocchi) => blocchi.reduce((documento, blocco) => applica(documento, blocco), '');

test('A: senza confini esce un solo guscio', async () => {
  assert.deepEqual(await raccogli('<main>ok</main>'), [{ tipo: 'guscio', html: '<main>ok</main>' }]);
});

test('A: il guscio esce prima che i dati esistano', async () => {
  const mai = comandata();
  const flusso = trasmetti(['<main>', sospeso('Caricamento...', mai.promise), '</main>']);
  assert.deepEqual(await flusso.next(), {
    done: false,
    value: { tipo: 'guscio', html: '<main><!--$0-->Caricamento...<!--/$0--></main>' },
  });
});

test('A: i confini escono in ordine di arrivo, il documento finale è in ordine di pagina', async () => {
  const info = comandata();
  const preset = comandata();
  const flusso = trasmetti(['[', sospeso('info?', info.promise), '|', sospeso('preset?', preset.promise), ']']);
  let documento = applica('', (await flusso.next()).value);
  preset.resolve('PRESET');
  const primo = (await flusso.next()).value;
  assert.deepEqual(primo, { tipo: 'contenuto', id: 1, html: 'PRESET' });
  documento = applica(documento, primo);
  assert.equal(documento, '[<!--$0-->info?<!--/$0-->|PRESET]');
  info.resolve('INFO');
  documento = applica(documento, (await flusso.next()).value);
  assert.equal(documento, '[INFO|PRESET]');
  assert.equal((await flusso.next()).done, true);
});

test('A: se chi legge è lento, l\'ordine resta quello di arrivo', async () => {
  const [a, b, c] = [comandata(), comandata(), comandata()];
  const flusso = trasmetti([sospeso('a?', a.promise), sospeso('b?', b.promise), sospeso('c?', c.promise)]);
  await flusso.next();
  for (const [quale, testo] of [[c, 'C'], [a, 'A'], [b, 'B']]) {
    quale.resolve(testo);
    await new Promise((r) => { setImmediate(r); });
  }
  const arrivi = [];
  for await (const blocco of flusso) arrivi.push(blocco.html);
  assert.deepEqual(arrivi, ['C', 'A', 'B']);
});

test('A: confini annidati, il figlio arriva dopo il padre con un id nuovo', async () => {
  const blocchi = await raccogli([
    sospeso('A?', Promise.resolve(['a(', sospeso('B?', Promise.resolve('b')), ')'])),
  ]);
  assert.deepEqual(blocchi.slice(1), [
    { tipo: 'contenuto', id: 0, html: 'a(<!--$1-->B?<!--/$1-->)' },
    { tipo: 'contenuto', id: 1, html: 'b' },
  ]);
  assert.equal(componi(blocchi), 'a(b)');
});

test('A: un confine fallito lascia il segnaposto e non ferma gli altri', async () => {
  const guasta = comandata();
  guasta.promise.catch(() => {});
  guasta.reject(new Error('db'));
  const blocchi = await raccogli([
    sospeso('non disponibile', guasta.promise), '-', sospeso('...', Promise.resolve('ok')),
  ]);
  assert.equal(blocchi.filter((b) => b.tipo === 'errore').length, 1);
  assert.equal(componi(blocchi), 'non disponibile-ok');
});

test('A: il contenuto con dollari si copia alla lettera', () => {
  const guscio = { tipo: 'guscio', html: '<!--$0-->x<!--/$0-->' };
  assert.equal(componi([guscio, { tipo: 'contenuto', id: 0, html: "$& $'" }]), "$& $'");
});

test('A: un blocco per un confine sconosciuto è un errore', () => {
  assert.throws(() => applica('<p></p>', { tipo: 'contenuto', id: 4, html: '' }), /4/);
});

test('B: le props della tappa 8 passano', () => {
  assert.deepEqual(nonSerializzabili({ name: 'Classic', pattern: [0, 4, 8], creato: new Date(0), dopo: Promise.resolve() }), []);
});

test('B: funzioni, simboli locali e istanze si fermano, con il percorso', () => {
  class Preset {}
  assert.deepEqual(
    nonSerializzabili({
      onSelect() {},
      presets: [{ nome: 'a' }, { nome: 'b', carica: () => {} }, new Preset()],
      locale: Symbol('x'),
      globale: Symbol.for('x'),
      nudo: Object.create(null),
    }),
    ['props.onSelect', 'props.presets[1].carica', 'props.presets[2]', 'props.locale', 'props.nudo'],
  );
});

test('B: Map, Set e cicli', () => {
  const ciclo = { nome: 'a', mappa: new Map([['ok', 1], ['no', () => {}]]), insieme: new Set([1, Symbol('y')]) };
  ciclo.se = ciclo;
  assert.deepEqual(nonSerializzabili(ciclo), ['props.mappa[1]', 'props.insieme[1]']);
});

test('B: un oggetto condiviso si segnala in ogni percorso', () => {
  const condiviso = { carica() {} };
  assert.deepEqual(nonSerializzabili({ a: condiviso, b: condiviso }), ['props.a.carica', 'props.b.carica']);
});
