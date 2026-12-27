import test from 'node:test';
import assert from 'node:assert/strict';

const { creaModello, installa } = await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

test('1. la griglia iniziale ha la forma richiesta ed è spenta', () => {
  const g = creaModello({ canali: 2, passi: 8 }).getGriglia();
  assert.equal(g.length, 2);
  assert.ok(g.every((r) => r.length === 8 && r.every((c) => c === false)));
});

test('1. modificare la copia, anche in profondità, non tocca lo stato', () => {
  const m = creaModello({ canali: 2, passi: 4 });
  const g = m.getGriglia();
  g[0][0] = true;
  g.pop();
  assert.equal(m.getGriglia().length, 2);
  assert.equal(m.getGriglia()[0][0], false);
});

test('1. la griglia in ingresso viene copiata', () => {
  const m = creaModello({ canali: 1, passi: 2 });
  const mia = [[true, false]];
  m.setGriglia(mia);
  mia[0][0] = false;
  assert.deepEqual(m.getGriglia(), [[true, false]]);
  assert.throws(() => m.setGriglia([[true]]), RangeError);
});

test('1. due modelli sono indipendenti', () => {
  const a = creaModello(), b = creaModello();
  a.alterna(0, 0);
  a.setBpm(90);
  assert.equal(b.getGriglia()[0][0], false);
  assert.equal(b.getBpm(), 120);
});

test('1. i metodi funzionano staccati e l\'oggetto è congelato', () => {
  const m = creaModello();
  const { alterna, getGriglia } = m;
  alterna(1, 2);
  assert.equal(getGriglia()[1][2], true);
  assert.ok(Object.isFrozen(m));
});

test('1. i valori non validi sono rifiutati senza effetti', () => {
  const m = creaModello();
  let avvisi = 0;
  m.osserva(() => { avvisi++; });
  for (const v of ['abc', NaN, '', 0, 301, undefined]) assert.throws(() => m.setBpm(v), RangeError);
  for (const [c, p] of [[-1, 0], [0, 16], [4, 0], [0, 1.5]]) assert.throws(() => m.alterna(c, p), RangeError);
  assert.equal(m.getBpm(), 120);
  assert.equal(avvisi, 0);
  m.setBpm('140');
  assert.equal(m.getBpm(), 140);
  assert.equal(avvisi, 1);
  m.setGriglia(m.getGriglia());
  assert.equal(avvisi, 2);
});

test('1. un osservatore si può annullare, anche durante l\'avviso', () => {
  const m = creaModello();
  const visti = [];
  const via = m.osserva(() => { visti.push('a'); via(); });
  m.osserva(() => visti.push('b'));
  m.alterna(0, 0);
  m.alterna(0, 0);
  assert.deepEqual(visti, ['a', 'b', 'b']);
});

test('2. le dipendenze arrivano alla fabbrica nell\'ordine dichiarato', () => {
  const s = {};
  installa(s, 'Config', [], () => ({ PASSI: 16 }));
  installa(s, 'Audio', [], () => 'audio');
  const ui = installa(s, 'Ui', ['Audio', 'Config'], (a, c) => [a, c.PASSI]);
  assert.deepEqual(ui, ['audio', 16]);
  assert.deepEqual(Object.keys(s), ['Config', 'Audio', 'Ui']);
});

test('2. l\'errore nomina il modulo e tutte le dipendenze mancanti', () => {
  const s = {};
  installa(s, 'Config', [], () => ({}));
  let chiamata = false;
  assert.throws(
    () => installa(s, 'Ui', ['Config', 'Model', 'Audio'], () => { chiamata = true; }),
    (e) => /Ui/.test(e.message) && /Model/.test(e.message) && /Audio/.test(e.message) && !/Config/.test(e.message)
  );
  assert.equal(chiamata, false);
  assert.equal('Ui' in s, false);
});

test('2. nomi ereditati da Object.prototype non contano come moduli', () => {
  assert.throws(() => installa({}, 'Ui', ['toString'], () => ({})), /toString/);
});

test('2. un modulo installato non si sovrascrive', () => {
  const s = {};
  const originale = installa(s, 'Config', [], () => ({}));
  assert.throws(() => installa(s, 'Config', [], () => ({})), /Config/);
  assert.throws(() => { s.Config = null; }, TypeError);
  assert.equal(s.Config, originale);
});
