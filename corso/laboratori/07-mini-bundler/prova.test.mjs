import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { existsSync, readFileSync } from 'node:fs';

const { risolvi, impacchetta, creaSequencer } = await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

/* Contesto nuovo: niente require, module o document presi da Node. */
const esegui = (bundle, globali = {}) => vm.runInNewContext(bundle, { ...globali }, { timeout: 1000 });

test('1a. risoluzione dei percorsi', () => {
  assert.equal(risolvi('src/index.js', './modules/ui'), 'src/modules/ui.js');
  assert.equal(risolvi('src/modules/ui.js', '../index.js'), 'src/index.js');
  assert.equal(risolvi('index.js', './a'), 'a.js');
  assert.throws(() => risolvi('src/index.js', 'lodash'), /lodash/);
});

test('1b. il valore del bundle è module.exports dell\'ingresso', () => {
  const file = {
    'src/index.js': "var m = require('./lib/somma'); module.exports = m(2, 3);",
    'src/lib/somma.js': 'module.exports = function (a, b) { return a + b; }; // fine'
  };
  assert.equal(esegui(impacchetta(file, 'src/index.js')), 5);
});

test('1b. lo stesso nome relativo indica file diversi in cartelle diverse', () => {
  const file = {
    'index.js': "module.exports = [require('./x'), require('./sotto/y')];",
    'x.js': "module.exports = 'x-radice';",
    'sotto/x.js': "module.exports = 'x-sotto';",
    'sotto/y.js': "module.exports = require('./x');"
  };
  assert.equal(esegui(impacchetta(file, 'index.js')).join(), 'x-radice,x-sotto');
});

test('1b. un modulo viene eseguito una volta ed è condiviso', () => {
  const file = {
    'index.js': "module.exports = require('./a') === require('./b');",
    'a.js': "module.exports = require('./stato');",
    'b.js': "module.exports = require('./stato');",
    'stato.js': 'conta(); module.exports = {};'
  };
  let volte = 0;
  assert.equal(esegui(impacchetta(file, 'index.js'), { conta: () => { volte++; } }), true);
  assert.equal(volte, 1);
});

test('1b. exports e module.exports si comportano come in Node', () => {
  const file = {
    'index.js': "module.exports = [require('./a').v, require('./b').v, require('./c').v];",
    'a.js': 'exports.v = 1;',
    'b.js': 'exports = { v: 2 };',
    'c.js': 'exports.v = 0; module.exports = { v: 3 };'
  };
  const [a, b, c] = esegui(impacchetta(file, 'index.js'));
  assert.deepEqual([a, b, c], [1, undefined, 3]);
});

test('1b. in un ciclo si vedono le esportazioni parziali', () => {
  const file = {
    'a.js': "exports.pronto = false; exports.visto = require('./b').visto; exports.pronto = true;",
    'b.js': "exports.visto = require('./a').pronto;"
  };
  const a = esegui(impacchetta(file, 'a.js'));
  assert.equal(a.visto, false);
  assert.equal(a.pronto, true);
});

test('1b. i file non raggiungibili restano fuori, quelli mancanti fermano la build', () => {
  const file = { 'index.js': '/* require("./assente") */ module.exports = 1;', 'inutile.js': "'sentinella';" };
  const bundle = impacchetta(file, 'index.js');
  assert.equal(esegui(bundle), 1);
  assert.ok(!bundle.includes('sentinella'));
  assert.throws(() => impacchetta({ 'index.js': "require('./assente');" }, 'index.js'),
    (e) => /assente\.js/.test(e.message) && /index\.js/.test(e.message));
});

const radice = new URL('../../../step3_commonjs_browserify/step3_commonjs_browserify/', import.meta.url);

test('1b. impacchetta i sorgenti veri della tappa 3', { skip: !existsSync(radice) }, () => {
  const nomi = ['src/index.js', 'src/modules/config.js', 'src/modules/model.js', 'src/modules/audio.js', 'src/modules/ui.js'];
  const file = Object.fromEntries(nomi.map((n) => [n, readFileSync(new URL(n, radice), 'utf8')]));
  const ascoltati = [];
  esegui(impacchetta(file, 'src/index.js'), { document: { addEventListener: (nome) => ascoltati.push(nome) } });
  assert.deepEqual(ascoltati, ['DOMContentLoaded']);
});

function banco({ accesi = [0, 2], passi = 4 } = {}) {
  const stato = { i: 0, muto: false, suona: false, bpm: 120 };
  const suoni = [];
  const timer = new Map();
  const intervalli = [];
  let prossimo = 1;
  const modello = {
    advanceClock: () => { stato.i = (stato.i + 1) % passi; },
    getActiveIndex: () => stato.i,
    resetClock: () => { stato.i = -1; },
    isMuted: () => stato.muto,
    isStepActive: (i) => accesi.includes(i),
    getSoundType: (i) => `suono${i}`,
    isPlaying: () => stato.suona,
    setPlaying: (v) => { stato.suona = v; },
    getBpm: () => stato.bpm,
    setBpm: (v) => { stato.bpm = Number(v); }
  };
  const sequencer = creaSequencer({
    modello,
    audio: { trigger: (t) => suoni.push(t) },
    pianifica: (fn, ms) => { timer.set(prossimo, fn); intervalli.push(ms); return prossimo++; },
    annulla: (id) => { timer.delete(id); }
  });
  const batti = (n) => { for (let k = 0; k < n; k++) for (const fn of [...timer.values()]) fn(); };
  return { sequencer, stato, suoni, timer, intervalli, batti };
}

test('2. suona i passi accesi e tace in muto', () => {
  const b = banco();
  b.sequencer.avvia();
  b.batti(4);
  assert.deepEqual(b.suoni, ['suono2', 'suono0']);
  b.stato.muto = true;
  b.batti(4);
  assert.equal(b.suoni.length, 2);
  assert.deepEqual(b.intervalli, [500]);
});

test('2. un solo timer, e nessuno dopo la fermata', () => {
  const b = banco();
  b.sequencer.ferma();
  assert.equal(b.stato.i, 0);
  b.sequencer.avvia();
  b.sequencer.avvia();
  assert.equal(b.timer.size, 1);
  b.batti(1);
  b.sequencer.ferma();
  assert.equal(b.timer.size, 0);
  assert.equal(b.stato.i, -1);
  assert.equal(b.stato.suona, false);
  b.sequencer.avvia();
  b.batti(1);
  assert.deepEqual(b.suoni, ['suono0']);
});

test('2. il cambio di tempo riavvia il timer solo se si suona', () => {
  const b = banco();
  b.sequencer.cambiaBpm(100);
  assert.equal(b.timer.size, 0);
  b.sequencer.avvia();
  b.batti(1);
  b.sequencer.cambiaBpm('90');
  assert.equal(b.timer.size, 1);
  assert.equal(b.stato.i, 1);
  assert.deepEqual(b.intervalli, [600, 667]);
});
