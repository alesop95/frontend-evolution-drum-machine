/*
 * src/modules/model.js
 *
 * require('./config') è sincrono e restituisce l'oggetto esportato da config.js.
 * Browserify risolve questo require() a compile time, non a runtime.
 *
 * Confronto con Step 2 (AMD):
 *
 *   AMD:       define(['config'], function(Config) { ... });
 *              // Config arriva come parametro iniettato da RequireJS
 *
 *   CommonJS:  var Config = require('./config');
 *              // Config è una variabile locale assegnata da require()
 *
 * L'effetto pratico è identico dal punto di vista dell'isolamento,
 * ma la sintassi CommonJS è più vicina a come si importano moduli
 * in qualsiasi linguaggio a moduli statici. Questo fu uno dei motivi
 * per cui la community Node.js — e poi l'intera industria JavaScript —
 * preferì CommonJS ad AMD.
 *
 * Testabilità in Node.js:
 *   node test/model.test.js
 *   → nessun browser, nessun DOM, nessun RequireJS necessario
 */
'use strict';

var Config = require('./config');

/* ── Stato privato ────────────────────────────────────────────────────────── */
var _steps       = Array(Config.STEP_COUNT).fill(false);
var _backup      = Array(Config.STEP_COUNT).fill(false);
var _activeIndex = 0;
var _mute        = false;
var _playing     = false;
var _bpm         = Config.DEFAULT_BPM;

var _soundTypes  = Config.INSTRUMENT_NAMES.map(function(name, i) {
  var group = Math.floor(i / Config.GROUP_SIZE);
  return Config.DEFAULT_SOUND_BY_GROUP[group] || 'perc';
});

/* ── API pubblica ─────────────────────────────────────────────────────────── */
module.exports = {

  getSteps:       function()  { return _steps.slice(); },
  getActiveIndex: function()  { return _activeIndex;   },
  isMuted:        function()  { return _mute;          },
  isPlaying:      function()  { return _playing;       },
  getBpm:         function()  { return _bpm;           },
  getSoundType:   function(i) { return _soundTypes[i]; },
  isStepActive:   function(i) { return _steps[i] === true; },

  toggleStep: function(i) {
    _steps[i] = !_steps[i];
  },

  advanceClock: function() {
    _activeIndex = (_activeIndex + 1) % Config.STEP_COUNT;
  },

  resetClock: function() {
    _activeIndex = -1;
  },

  setPlaying: function(v) { _playing = !!v;              },
  setBpm:     function(v) { _bpm = parseInt(v, 10);      },

  toggleMute: function() {
    if (!_mute) {
      _backup = _steps.slice();
      _steps  = Array(Config.STEP_COUNT).fill(false);
    } else {
      _steps  = _backup.slice();
      _backup = Array(Config.STEP_COUNT).fill(false);
    }
    _mute = !_mute;
  },

  cycleSoundType: function(i) {
    var types = Config.SOUND_TYPES;
    var next  = (types.indexOf(_soundTypes[i]) + 1) % types.length;
    _soundTypes[i] = types[next];
    return _soundTypes[i];
  },

  setDemoPattern: function() {
    [0, 4, 8, 12, 2, 6, 10, 14].forEach(function(i) {
      _steps[i] = true;
    });
  },

  /*
   * reset() — nuovo in questo step.
   * Con i test unitari emerge l'esigenza di resettare lo stato
   * tra un test e l'altro. In precedenza non esisteva questo metodo
   * perché non esistevano test: lo stato veniva resettato
   * ricaricando la pagina.
   */
  reset: function() {
    _steps       = Array(Config.STEP_COUNT).fill(false);
    _backup      = Array(Config.STEP_COUNT).fill(false);
    _activeIndex = 0;
    _mute        = false;
    _playing     = false;
    _bpm         = Config.DEFAULT_BPM;
    _soundTypes  = Config.INSTRUMENT_NAMES.map(function(name, i) {
      return Config.DEFAULT_SOUND_BY_GROUP[Math.floor(i / Config.GROUP_SIZE)] || 'perc';
    });
  }
};
