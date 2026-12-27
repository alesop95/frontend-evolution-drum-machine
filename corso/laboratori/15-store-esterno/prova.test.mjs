import test from 'node:test';
import assert from 'node:assert/strict';

const { creaStore, seleziona, creaInterruttore } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

/* Imita il contratto di useSyncExternalStore: rilegge, confronta e conta i render. */
function osserva(sorgente) {
  const letto = { valore: undefined, render: 0 };
  const rendi = () => {
    letto.valore = sorgente.istantanea();
    assert.ok(Object.is(letto.valore, sorgente.istantanea()), 'istantanea instabile: React entrerebbe in ciclo');
    letto.render += 1;
  };
  rendi();
  letto.smonta = sorgente.iscrivi(() => { if (!Object.is(letto.valore, sorgente.istantanea())) rendi(); });
  return letto;
}
const nuovo = () => creaStore({ inRiproduzione: false, passo: -1 });

test('1. istantanea stabile, nuova solo quando cambia', () => {
  const store = nuovo();
  const prima = store.istantanea();
  assert.equal(store.istantanea(), prima);
  store.pubblica({ passo: -1 });
  assert.equal(store.istantanea(), prima);
  store.pubblica({ passo: 3 });
  assert.deepEqual(store.istantanea(), { inRiproduzione: false, passo: 3 });
  assert.equal(prima.passo, -1, 'la vecchia istantanea non va modificata');
});

test('1. avvisi e disiscrizione', () => {
  const { iscrivi, pubblica } = nuovo();
  let n = 0;
  const conta = () => { n += 1; };
  const via = iscrivi(conta);
  iscrivi(conta);
  pubblica({ passo: 0 });
  assert.equal(n, 2);
  pubblica({ passo: 0 });
  assert.equal(n, 2, 'nessun avviso se niente cambia');
  via();
  via();
  pubblica({ passo: 1 });
  assert.equal(n, 3, 'la seconda iscrizione deve restare');
});

test('1. chi è disiscritto durante l\'avviso non viene chiamato', () => {
  const store = nuovo();
  const chiamati = [];
  let viaB = () => {};
  store.iscrivi(() => { chiamati.push('a'); viaB(); });
  viaB = store.iscrivi(() => chiamati.push('b'));
  store.pubblica({ passo: 0 });
  assert.deepEqual(chiamati, ['a']);
});

test('2. chi legge un booleano non segue i passi', () => {
  const store = nuovo();
  const tasto = osserva(seleziona(store, (s) => s.inRiproduzione));
  const testina = osserva(seleziona(store, (s) => s.passo));
  store.pubblica({ inRiproduzione: true, passo: 0 });
  for (let passo = 1; passo < 16; passo++) store.pubblica({ passo });
  assert.equal(tasto.render, 2);
  assert.equal(testina.render, 17);
  testina.smonta();
  store.pubblica({ passo: 0 });
  assert.equal(testina.render, 17);
});

test('2. un selettore che crea oggetti resta stabile', () => {
  const store = nuovo();
  let esecuzioni = 0;
  const uguale = (a, b) => a.battito === b.battito && a.attivo === b.attivo;
  const vista = seleziona(store, (s) => {
    esecuzioni += 1;
    return { battito: Math.floor(s.passo / 4), attivo: s.inRiproduzione };
  }, uguale);
  const letto = osserva(vista);
  assert.equal(esecuzioni, 1, 'a stato invariato il selettore non si riesegue');
  store.pubblica({ inRiproduzione: true, passo: 0 });
  for (let passo = 1; passo < 16; passo++) store.pubblica({ passo });
  assert.equal(letto.render, 5, 'montaggio e quattro battiti');
  assert.deepEqual(letto.valore, { battito: 3, attivo: true });
});

test('2. la vista avvisa solo quando il valore selezionato cambia', () => {
  const store = nuovo();
  const vista = seleziona(store, (s) => s.inRiproduzione);
  let avvisi = 0;
  vista.iscrivi(() => { avvisi += 1; });
  store.pubblica({ passo: 5 });
  assert.equal(avvisi, 0);
  store.pubblica({ inRiproduzione: true });
  assert.equal(avvisi, 1);
});

/* Una promessa che si risolve o fallisce a comando. */
function interruttore() {
  const eventi = [];
  const aperte = [];
  const risveglia = () => new Promise((risolvi, rifiuta) => { aperte.push({ risolvi, rifiuta }); });
  return { eventi, aperte, ...creaInterruttore(risveglia, () => eventi.push('parti'), () => eventi.push('smetti')) };
}

test('3. percorso normale', async () => {
  const { avvia, ferma, aperte, eventi } = interruttore();
  const a = avvia();
  const b = avvia();
  assert.equal(aperte.length, 1);
  aperte[0].risolvi();
  await Promise.all([a, b]);
  ferma();
  ferma();
  assert.deepEqual(eventi, ['parti', 'smetti']);
});

test('3. fermato durante l\'attesa non parte', async () => {
  const { avvia, ferma, aperte, eventi } = interruttore();
  const a = avvia();
  ferma();
  aperte[0].risolvi();
  await a;
  assert.deepEqual(eventi, []);
});

test('3. avvia, ferma, avvia: parte una volta, in qualunque ordine finiscano le attese', async () => {
  for (const ordine of [[0, 1], [1, 0]]) {
    const { avvia, ferma, aperte, eventi } = interruttore();
    const a = avvia();
    ferma();
    const b = avvia();
    for (const i of ordine) aperte[i].risolvi();
    await Promise.all([a, b]);
    assert.deepEqual(eventi, ['parti']);
  }
});

test('3. un errore si propaga, si può riprovare e non disturba il tentativo nuovo', async () => {
  const { avvia, ferma, aperte, eventi } = interruttore();
  const a = avvia();
  aperte[0].rifiuta(new Error('vietato'));
  await assert.rejects(a, /vietato/);
  const b = avvia();
  ferma();
  const c = avvia();
  aperte[1].rifiuta(new Error('superato'));
  await assert.rejects(b, /superato/);
  aperte[2].risolvi();
  await c;
  assert.deepEqual(eventi, ['parti']);
});
