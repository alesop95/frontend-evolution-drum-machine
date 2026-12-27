/*
 * test/model.test.js
 *
 * Primo test unitario del progetto. Eseguibile con:
 *   node test/model.test.js
 *
 * Non serve nessun framework di test, nessun browser, nessun DOM.
 * Il modulo Model è puro JavaScript che dipende solo da Config:
 * entrambi funzionano in Node.js senza modifiche.
 *
 * Questo è il valore concreto di CommonJS rispetto ad AMD per il testing:
 * i moduli AMD erano pensati per il browser e dipendevano da RequireJS
 * anche nei test. I moduli CommonJS funzionano ovunque giri Node.js.
 *
 * In un progetto reale del 2013-2015 si usava Mocha come test runner
 * e Assert (incluso in Node.js) o Chai come libreria di asserzioni.
 * Qui si usa solo Assert per non aggiungere dipendenze esterne.
 */
'use strict';

var assert = require('assert');
var Model  = require('../src/modules/model');

var passed = 0;
var failed = 0;

function test(description, fn) {
  try {
    Model.reset(); /* pulisce lo stato prima di ogni test */
    fn();
    console.log('  PASS  ' + description);
    passed++;
  } catch (e) {
    console.log('  FAIL  ' + description);
    console.log('         ' + e.message);
    failed++;
  }
}

console.log('\nModel — test unitari\n');

test('stato iniziale: tutti gli step sono false', function() {
  var steps = Model.getSteps();
  assert.strictEqual(steps.length, 16);
  assert.ok(steps.every(function(s) { return s === false; }));
});

test('toggleStep attiva uno step', function() {
  Model.toggleStep(3);
  assert.strictEqual(Model.isStepActive(3), true);
});

test('toggleStep due volte riporta allo stato iniziale', function() {
  Model.toggleStep(5);
  Model.toggleStep(5);
  assert.strictEqual(Model.isStepActive(5), false);
});

test('advanceClock incrementa activeIndex', function() {
  assert.strictEqual(Model.getActiveIndex(), 0);
  Model.advanceClock();
  assert.strictEqual(Model.getActiveIndex(), 1);
});

test('advanceClock wrappa a 0 dopo 16 passi', function() {
  for (var i = 0; i < 16; i++) { Model.advanceClock(); }
  assert.strictEqual(Model.getActiveIndex(), 0);
});

test('toggleMute azzera gli step e li ripristina', function() {
  Model.toggleStep(0);
  Model.toggleStep(7);
  Model.toggleMute();
  assert.ok(Model.getSteps().every(function(s) { return s === false; }));
  Model.toggleMute();
  var restored = Model.getSteps();
  assert.strictEqual(restored[0], true);
  assert.strictEqual(restored[7], true);
});

test('cycleSoundType cicla tra i tipi disponibili', function() {
  var first = Model.getSoundType(0);     /* 'kick' */
  var second = Model.cycleSoundType(0);  /* 'snare' */
  assert.notStrictEqual(first, second);
  /* dopo N cicli torna al tipo iniziale */
  var types = ['kick','snare','hat','clap','tom','perc'];
  for (var i = 1; i < types.length; i++) { Model.cycleSoundType(0); }
  assert.strictEqual(Model.getSoundType(0), first);
});

test('setBpm aggiorna il BPM', function() {
  Model.setBpm(140);
  assert.strictEqual(Model.getBpm(), 140);
});

test('getSteps restituisce una copia, non il riferimento interno', function() {
  var steps = Model.getSteps();
  steps[0] = true; /* modifica la copia */
  assert.strictEqual(Model.isStepActive(0), false); /* il Model non cambia */
});

console.log('\n' + passed + ' passed, ' + failed + ' failed\n');
process.exit(failed > 0 ? 1 : 0);
