/*
 * test/model.test.js
 *
 * Node.js non supporta ES6 import nativamente senza configurazione
 * (il supporto arriva con --experimental-vm-modules in Node 12+
 * e diventa stabile in Node 20+). In questo step usiamo @babel/register
 * per transpilare i file ES6 al volo durante il test.
 *
 * In un progetto reale del 2015-2017 si usava Mocha con babel-register:
 *   mocha --require @babel/register test/*.test.js
 *
 * Questo file usa require() perché Node.js lo esegue prima della
 * transpilazione; @babel/register intercetta poi i require() successivi
 * e transpila i file ES6 import/export al volo.
 *
 * Eseguire con:
 *   npm install
 *   node -e "require('@babel/register')({presets:['@babel/preset-env']}); require('./test/model.test.js')"
 *
 * Oppure: node --experimental-vm-modules test/model.test.mjs (Node 20+)
 */

/* eslint-disable @typescript-eslint/no-var-requires */
require('@babel/register')({ presets: ['@babel/preset-env'] });

const assert = require('assert');
const Model  = require('../src/modules/model.js').default;

let passed = 0, failed = 0;

function test(desc, fn) {
  try {
    Model.reset();
    fn();
    console.log(`  PASS  ${desc}`);
    passed++;
  } catch(e) {
    console.log(`  FAIL  ${desc}`);
    console.log(`         ${e.message}`);
    failed++;
  }
}

console.log('\nModel ES6 — test unitari\n');

test('stato iniziale: 16 step tutti false', () => {
  assert.strictEqual(Model.steps.length, 16);
  assert.ok(Model.steps.every(s => s === false));
});

test('toggleStep attiva uno step', () => {
  Model.toggleStep(3);
  assert.strictEqual(Model.isStepActive(3), true);
});

test('getter steps restituisce copia immutabile', () => {
  const s = Model.steps;
  s[0] = true;
  assert.strictEqual(Model.isStepActive(0), false);
});

test('setter bpm aggiorna il valore', () => {
  Model.bpm = '140';
  assert.strictEqual(Model.bpm, 140);
});

test('advanceClock wrappa a 0 dopo 16 passi', () => {
  for (let i = 0; i < 16; i++) Model.advanceClock();
  assert.strictEqual(Model.activeIndex, 0);
});

test('toggleMute preserva e ripristina gli step', () => {
  Model.toggleStep(5); Model.toggleStep(9);
  Model.toggleMute();
  assert.ok(Model.steps.every(s => s === false));
  Model.toggleMute();
  assert.strictEqual(Model.steps[5], true);
  assert.strictEqual(Model.steps[9], true);
});

test('cycleSoundType cicla e ritorna al tipo iniziale', () => {
  const first = Model.getSoundType(0);
  const TYPES = ['kick','snare','hat','clap','tom','perc'];
  for (let i = 0; i < TYPES.length; i++) Model.cycleSoundType(0);
  assert.strictEqual(Model.getSoundType(0), first);
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
