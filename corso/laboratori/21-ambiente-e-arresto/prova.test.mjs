import test from 'node:test';
import assert from 'node:assert/strict';

const { leggiAmbiente, maschera, creaArresto } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

const SCHEMA = {
  PORTA: { tipo: 'intero', min: 1, max: 65535, predefinito: 3000 },
  MODO: { tipo: 'scelta', valori: ['prova', 'produzione'] },
  CHIAVE: { tipo: 'testo', segreto: true },
};
const errore = (ambiente, schema = SCHEMA) => {
  try { leggiAmbiente(schema, ambiente); } catch (e) { return e.message; }
  return null;
};

test('1. converte, applica i predefiniti e tiene solo ciò che conosce', () => {
  const c = leggiAmbiente(SCHEMA, { PORTA: '8080', MODO: 'prova', CHIAVE: 'k', PATH: '/bin' });
  assert.deepEqual(c, { PORTA: 8080, MODO: 'prova', CHIAVE: 'k' });
  assert.ok(Object.isFrozen(c));
  assert.equal(leggiAmbiente(SCHEMA, { PORTA: '  ', MODO: 'prova', CHIAVE: 'k' }).PORTA, 3000);
});

test('1. elenca tutti i problemi in un solo errore', () => {
  assert.equal(errore({ PORTA: '80a', MODO: 'x' }), [
    'Ambiente non valido',
    'PORTA: atteso un numero intero, ricevuto "80a"',
    'MODO: valori ammessi: prova, produzione, ricevuto "x"',
    'CHIAVE: manca',
  ].join('\n'));
});

test('1. rifiuta gli interi scritti a metà e quelli fuori limite', () => {
  const con = (PORTA) => errore({ PORTA, MODO: 'prova', CHIAVE: 'k' });
  for (const p of ['1e3', '3.5', '0x10', '+1']) assert.match(con(p) ?? '', /atteso un numero intero/, p);
  for (const p of ['0', '65536', '-1']) assert.match(con(p) ?? '', /fra 1 e 65535/, p);
  assert.equal(con('65535'), null);
});

test('1. un segreto non valido non compare nel messaggio', () => {
  const schema = { PIN: { tipo: 'intero', segreto: true } };
  assert.equal(errore({ PIN: 'valore-riservato' }, schema), 'Ambiente non valido\nPIN: atteso un numero intero, ricevuto [nascosto]');
});

test('2. maschera ogni occorrenza, alla lettera', () => {
  assert.equal(maschera('a=k.1 b=k.1 c=kx1', ['k.1']), 'a=[nascosto] b=[nascosto] c=kx1');
  assert.equal(maschera('nulla da coprire', ['']), 'nulla da coprire');
});

test('2. un segreto contenuto in un altro non ne scopre il resto', () => {
  const segreti = Object.freeze(['abc', 'abc-lungo']);
  assert.equal(maschera('usa abc-lungo e abc', segreti), 'usa [nascosto] e [nascosto]');
});

test('2. un segreto che compare nel segnaposto non lo rovina', () => {
  assert.equal(maschera('usa abc e o', ['abc', 'o']), 'usa [nascosto] e [nascosto]');
});

function orologioFinto() {
  let ora = 0;
  let prossimo = 1;
  const attesi = new Map();
  return {
    imposta: (f, ms) => { attesi.set(prossimo, { f, quando: ora + ms }); return prossimo++; },
    annulla: (id) => { attesi.delete(id); },
    avanza(ms) {
      ora += ms;
      for (const [id, a] of [...attesi]) if (a.quando <= ora) { attesi.delete(id); a.f(); }
    },
    inAttesa: () => attesi.size,
  };
}
function rinviata() {
  let risolvi;
  const promessa = new Promise((r) => { risolvi = r; });
  return { promessa, risolvi };
}
// Lascia eseguire tutte le continuazioni già pronte senza dipendere dal tempo.
const assesta = () => new Promise((r) => { setImmediate(r); });

function scena(altro = {}) {
  const righe = [];
  const uscite = [];
  const orologio = orologioFinto();
  const richieste = rinviata();
  const arresto = creaArresto({
    chiudiServer: () => { righe.push('inizio server'); return richieste.promessa; },
    risorse: [
      { nome: 'database', chiudi: async () => { righe.push('inizio database'); } },
      { nome: 'coda', chiudi: async () => { righe.push('inizio coda'); } },
    ],
    orologio, limite: 10_000, esci: (c) => uscite.push(c), registra: (r) => righe.push(r), ...altro,
  });
  return { arresto, righe, uscite, orologio, richieste };
}

test('3. aspetta le richieste in corso, poi chiude le risorse al contrario', async () => {
  const s = scena();
  assert.equal(s.arresto.pronto(), true);
  s.arresto.arresta();
  assert.equal(s.arresto.pronto(), false);
  await assesta();
  assert.deepEqual(s.righe, ['inizio server']);
  assert.deepEqual(s.uscite, []);
  s.richieste.risolvi();
  await assesta();
  assert.deepEqual(s.righe, ['inizio server', 'chiuso server', 'inizio coda', 'chiuso coda', 'inizio database', 'chiuso database']);
  assert.deepEqual(s.uscite, [0]);
  assert.equal(s.orologio.inAttesa(), 0);
});

test('3. due segnali fanno un solo arresto', async () => {
  const s = scena();
  assert.equal(s.arresto.arresta(), s.arresto.arresta());
  s.richieste.risolvi();
  await assesta();
  assert.equal(s.righe.filter((r) => r === 'inizio server').length, 1);
  assert.deepEqual(s.uscite, [0]);
});

test('3. mentre il server si chiude non è già più pronto, e un secondo segnale non riparte', async () => {
  const letture = [];
  const s = scena({
    chiudiServer: async () => {
      letture.push(s.arresto.pronto());
      s.arresto.arresta();
    },
  });
  s.arresto.arresta();
  await assesta();
  assert.deepEqual(letture, [false]);
  assert.deepEqual(s.uscite, [0]);
});

test('3. una chiusura fallita non ferma le altre', async () => {
  const chiuse = [];
  const s = scena({
    risorse: [
      { nome: 'database', chiudi: async () => { chiuse.push('database'); } },
      { nome: 'coda', chiudi: () => { throw new Error('rotta'); } },
    ],
  });
  s.richieste.risolvi();
  s.arresto.arresta();
  await assesta();
  assert.deepEqual(chiuse, ['database']);
  assert.ok(s.righe.includes('errore coda'));
  assert.deepEqual(s.uscite, [1]);
});

test('3. allo scadere del limite esce con 1 e non prosegue', async () => {
  const s = scena();
  s.arresto.arresta();
  await assesta();
  s.orologio.avanza(9_999);
  assert.deepEqual(s.uscite, []);
  s.orologio.avanza(1);
  assert.deepEqual(s.uscite, [1]);
  assert.equal(s.righe.at(-1), 'tempo scaduto');
  s.richieste.risolvi();
  await assesta();
  assert.deepEqual(s.uscite, [1]);
  assert.ok(!s.righe.includes('inizio database'));
});
