import test from 'node:test';
import assert from 'node:assert/strict';

const { ordineTopologico, ondate, creaCaricatore } = await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

/* Il grafo dichiarato dalla tappa 2. */
const TAPPA2 = {
  main: ['ui'],
  ui: ['config', 'model', 'audio'],
  model: ['config'],
  audio: ['config'],
  config: []
};

test('1a. ordina la tappa 2', () => {
  assert.deepEqual(ordineTopologico(TAPPA2, 'main'), ['config', 'model', 'audio', 'ui', 'main']);
});

test('1a. ignora i moduli non raggiungibili', () => {
  assert.deepEqual(ordineTopologico({ a: [], b: ['a'] }, 'a'), ['a']);
});

test('1a. un rombo non è un ciclo', () => {
  assert.deepEqual(ordineTopologico({ a: ['b', 'c'], b: ['d'], c: ['d'], d: [] }, 'a'), ['d', 'b', 'c', 'a']);
});

test('1a. segnala il ciclo senza il percorso che ci arriva', () => {
  const g = { ingresso: ['a'], a: ['b'], b: ['c'], c: ['a'] };
  assert.throws(() => ordineTopologico(g, 'ingresso'), (e) => {
    assert.deepEqual(e.ciclo, ['a', 'b', 'c', 'a']);
    return true;
  });
  assert.throws(() => ordineTopologico({ a: ['a'] }, 'a'), (e) => {
    assert.deepEqual(e.ciclo, ['a', 'a']);
    return true;
  });
});

test('1a. nomina la dipendenza mancante e chi la richiede', () => {
  assert.throws(() => ordineTopologico({ ui: ['modle'] }, 'ui'), (e) => /modle/.test(e.message) && /ui/.test(e.message));
});

test('1b. ondate della tappa 2', () => {
  assert.deepEqual(ondate(TAPPA2, 'main'), [['main'], ['ui'], ['config', 'model', 'audio']]);
});

test('1b. una catena costa un\'ondata per anello', () => {
  assert.equal(ondate({ a: ['b'], b: ['c'], c: ['d'], d: [] }, 'a').length, 4);
});

test('1b. termina anche con un ciclo', () => {
  assert.deepEqual(ondate({ a: ['b'], b: ['a'] }, 'a'), [['a'], ['b']]);
});

test('2. le definizioni arrivano in qualunque ordine e non si eseguono da sole', () => {
  const { define, require } = creaCaricatore();
  const eseguite = [];
  define('ui', ['config', 'model'], (c, m) => { eseguite.push('ui'); return [c, m]; });
  define('model', ['config'], (c) => { eseguite.push('model'); return `modello-${c}`; });
  define('inutile', [], () => { eseguite.push('inutile'); });
  define('config', [], () => { eseguite.push('config'); return 16; });
  assert.deepEqual(eseguite, []);
  assert.deepEqual(require(['ui'], (ui) => ui), [16, 'modello-16']);
  assert.deepEqual(eseguite, ['config', 'model', 'ui']);
});

test('2. chi chiede due volte riceve la stessa istanza', () => {
  const { define, require } = creaCaricatore();
  let volte = 0;
  define('model', [], () => { volte++; return {}; });
  const uno = require(['model'], (m) => m);
  const due = require(['model', 'model'], (a, b) => { assert.equal(a, b); return a; });
  assert.equal(uno, due);
  assert.equal(volte, 1);
});

test('2. un modulo che vale undefined non viene rieseguito', () => {
  const { define, require } = creaCaricatore();
  let volte = 0;
  define('effetto', [], () => { volte++; });
  require(['effetto'], () => {});
  require(['effetto'], () => {});
  assert.equal(volte, 1);
});

test('2. cicli e assenze fermano tutto prima delle fabbriche', () => {
  const { define, require } = creaCaricatore();
  let eseguite = 0;
  const f = () => { eseguite++; };
  define('sano', [], f);
  define('a', ['sano', 'b'], f);
  define('b', ['a'], f);
  define('c', ['sano', 'assente'], f);
  assert.throws(() => require(['a'], () => {}), (e) => { assert.deepEqual(e.ciclo, ['a', 'b', 'a']); return true; });
  assert.throws(() => require(['sano', 'c'], () => {}), /assente/);
  assert.equal(eseguite, 0);
  assert.throws(() => define('sano', [], f), /sano/);
});
