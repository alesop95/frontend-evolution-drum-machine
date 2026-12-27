/*
 * src/modules/config.js
 *
 * Sintassi CommonJS: module.exports assegna il valore pubblico del modulo.
 * Chi fa require('./config') riceve esattamente questo oggetto.
 *
 * Confronto diretto con AMD (Step 2):
 *
 *   AMD:       define([], function() { return { STEP_COUNT: 16 }; });
 *   CommonJS:  module.exports = { STEP_COUNT: 16 };
 *
 * La differenza non è solo sintattica. In AMD il modulo viene valutato
 * in modo asincrono nel browser; la factory function viene eseguita
 * solo quando RequireJS ha terminato il caricamento di tutte le dipendenze.
 * In CommonJS il require() è sincrono: quando viene eseguito, il modulo
 * richiesto è già stato caricato e il suo valore è immediatamente disponibile.
 * Questo funziona nel browser solo grazie a Browserify, che pre-risolve
 * il grafo e incorpora tutti i moduli nel bundle in ordine topologico.
 *
 * Il vantaggio operativo è che questo stesso file funziona identicamente
 * in Node.js: è testabile con `node test/config.test.js` senza browser.
 */
'use strict';

module.exports = {
  STEP_COUNT:  16,
  GROUP_SIZE:  4,
  DEFAULT_BPM: 120,

  INSTRUMENT_NAMES: [
    'Kick', 'Snare', 'Hat',  'Tom1',
    'Tom2', 'Clave', 'Cowbl','Shkr',
    'Clap', 'Rim',   'Cymb', 'Perc',
    'Bass1','Bass2', 'Lead', 'Pad'
  ],

  SOUND_TYPES:  ['kick', 'snare', 'hat', 'clap', 'tom', 'perc'],
  STEP_COLORS:  ['g0', 'g1', 'g2', 'g3'],

  DEFAULT_SOUND_BY_GROUP: ['kick', 'snare', 'hat', 'clap']
};
