/*
 * js/modules/config.js
 *
 * Modulo AMD senza dipendenze.
 * define() con array vuoto [] significa: questo modulo non dipende
 * da nessun altro. La factory function riceve zero argomenti e
 * restituisce l'oggetto di configurazione.
 *
 * Confronto con Step 1:
 *   Step 1: var DrumMachine = DrumMachine || {};
 *           DrumMachine.Config = (function() { ... return {...}; }());
 *
 *   Step 2: define([], function() { return {...}; });
 *
 * La differenza è sostanziale: nel Module Pattern il namespace
 * DrumMachine era ancora una variabile globale. Qui non esiste
 * nessuna variabile globale — il modulo è un valore restituito
 * dalla factory e consegnato da RequireJS a chi lo richiede.
 */
define([], function() {
  'use strict';

  return {
    STEP_COUNT:   16,
    GROUP_SIZE:   4,
    DEFAULT_BPM:  120,

    INSTRUMENT_NAMES: [
      'Kick', 'Snare', 'Hat', 'Tom1',
      'Tom2', 'Clave', 'Cowbl', 'Shkr',
      'Clap', 'Rim', 'Cymb', 'Perc',
      'Bass1', 'Bass2', 'Lead', 'Pad'
    ],

    SOUND_TYPES: ['kick', 'snare', 'hat', 'clap', 'tom', 'perc'],

    STEP_COLORS: ['g0', 'g1', 'g2', 'g3'],

    /*
     * Mappa dal tipo di suono ai colori del tema.
     * Nella versione Module Pattern questa era informazione
     * distribuita tra CSS e JS. Qui è centralizzata in Config.
     */
    SOUND_COLOR_HINT: {
      kick:  '#b83030',
      snare: '#c06818',
      hat:   '#b8a018',
      clap:  '#b0afaa',
      tom:   '#306080',
      perc:  '#507030'
    }
  };
});
