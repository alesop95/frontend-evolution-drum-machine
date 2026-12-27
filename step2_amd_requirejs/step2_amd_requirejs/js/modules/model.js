/*
 * js/modules/model.js
 *
 * define(['config'], function(Config) {...})
 *
 * La dipendenza da 'config' è dichiarata esplicitamente nell'array.
 * RequireJS garantisce che Config sia già caricato e risolto
 * prima di invocare la factory function. Il programmatore non
 * si preoccupa dell'ordine: lo dichiara e RequireJS lo rispetta.
 *
 * Questo è il salto qualitativo rispetto al Module Pattern:
 * le dipendenze sono parte del contratto del modulo, non un
 * presupposto silenzioso sull'ordine dei tag script nell'HTML.
 */
define(['config'], function(Config) {
  'use strict';

  /* ── Stato privato ────────────────────────────────────────────────────────── */
  var _steps       = Array(Config.STEP_COUNT).fill(false);
  var _backup      = Array(Config.STEP_COUNT).fill(false);
  var _activeIndex = 0;
  var _mute        = false;
  var _playing     = false;
  var _bpm         = Config.DEFAULT_BPM;

  /*
   * _soundTypes: array parallelo agli step.
   * Novità rispetto agli step precedenti: la configurazione
   * iniziale deriva da Config, ma l'utente può modificarla
   * a runtime canale per canale. Il Model è l'unica fonte
   * di verità per questo dato — non il DOM, non il CSS.
   */
  var _soundTypes = Config.INSTRUMENT_NAMES.map(function(name, i) {
    var group = Math.floor(i / Config.GROUP_SIZE);
    var defaults = ['kick', 'snare', 'hat', 'clap'];
    return defaults[group] || 'perc';
  });

  /* ── API pubblica ─────────────────────────────────────────────────────────── */
  return {

    /* Lettura — nessun accesso diretto allo stato interno */
    getSteps:        function()  { return _steps.slice(); },
    getActiveIndex:  function()  { return _activeIndex; },
    isMuted:         function()  { return _mute; },
    isPlaying:       function()  { return _playing; },
    getBpm:          function()  { return _bpm; },
    getSoundType:    function(i) { return _soundTypes[i]; },
    isStepActive:    function(i) { return _steps[i] === true; },

    /* Mutazioni — ogni metodo rappresenta un'azione semantica */
    toggleStep: function(i) {
      _steps[i] = !_steps[i];
    },

    advanceClock: function() {
      _activeIndex = (_activeIndex + 1) % Config.STEP_COUNT;
    },

    resetClock: function() {
      _activeIndex = -1;
    },

    setPlaying: function(v) {
      _playing = !!v;
    },

    setBpm: function(v) {
      _bpm = parseInt(v, 10);
    },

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
    }
  };
});
