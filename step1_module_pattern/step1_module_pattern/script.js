è critico   ║
║  ─ Nessun lazy loading: tutto caricato subito                               ║
║  ─ Test unitari difficili: i moduli non sono importabili individualmente    ║
║  ─ Il render() rimane O(n): stessa inefficienza della versione flat         ║
║  ─ Build step assente: concatenazione manuale per la produzione             ║
╚══════════════════════════════════════════════════════════════════════════════╝
-->

<style>
/* ── Reset e base ──────────────────────────────────────────────────────────── */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

body {
  background: #111318;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-family: 'Courier New', monospace;
  color: #c8c5bc;
  padding: 24px;
}

/* ── Header ────────────────────────────────────────────────────────────────── */
.page-header {
  text-align: center;
  margin-bottom: 28px;
}

.page-header h1 {
  font-size: 1.1rem;
  letter-spacing: 0.3em;
  color: #7eb8f7;
  text-transform: uppercase;
  font-weight: 400;
}

.page-header .epoch {
  font-size: 0.7rem;
  color: #555;
  margin-top: 5px;
  letter-spacing: 0.15em;
}

/* ── Macchina ───────────────────────────────────────────────────────────────── */
#drum-machine {
  width: 100%;
  max-width: 860px;
  background: #1e2128;
  border: 1px solid #2e3138;
  border-radius: 10px;
  padding: 18px 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* ── Barra controlli ────────────────────────────────────────────────────────── */
#controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 2px;
}

#controls-left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.ctrl-label {
  font-size: 0.65rem;
  letter-spacing: 0.12em;
  color: #555;
  text-transform: uppercase;
}

#bpm-range {
  -webkit-appearance: none;
  appearance: none;
  width: 110px;
  height: 3px;
  background: #333;
  border-radius: 2px;
  outline: none;
  cursor: pointer;
}

#bpm-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #7eb8f7;
  cursor: pointer;
}

#bpm-val {
  font-size: 0.8rem;
  color: #7eb8f7;
  min-width: 36px;
}

#play-btn {
  background: #1a3020;
  color: #6ecf8a;
  border: 1px solid #2a5030;
  border-radius: 5px;
  padding: 4px 14px;
  font-family: 'Courier New', monospace;
  font-size: 0.75rem;
  letter-spacing: 0.1em;
  cursor: pointer;
  transition: background 0.15s;
}

#play-btn:hover { background: #233d2a; }
#play-btn.playing { background: #3a1a1a; color: #ef8888; border-color: #5a2a2a; }

#mute-btn {
  font-size: 1.4rem;
  cursor: pointer;
  color: #888;
  user-select: none;
  transition: color 0.2s;
  line-height: 1;
  background: none;
  border: none;
}

#mute-btn.muted { color: #444; }

#step-display {
  font-size: 0.65rem;
  color: #444;
  letter-spacing: 0.05em;
  min-width: 60px;
  text-align: right;
}

/* ── Canali strumentali ─────────────────────────────────────────────────────── */
#tunes {
  display: flex;
  justify-content: space-evenly;
  align-items: center;
  background: #171a1f;
  border-radius: 6px;
  padding: 8px 10px;
  height: 140px;
  border: 1px solid #2a2d33;
}

.tune {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 46px;
}

.light {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #1c1f25;
  border: 1px solid #2e3138;
  transition: background 0.04s, box-shadow 0.04s;
  flex-shrink: 0;
}

.light.on {
  background: #4aff88;
  box-shadow: 0 0 6px rgba(74, 255, 136, 0.5);
}

.tune-label {
  font-size: 6.5px;
  color: #445;
  letter-spacing: 0.05em;
  text-align: center;
  flex-shrink: 0;
  text-transform: uppercase;
}

/* Nomi strumenti cliccabili per cambiare il suono */
.tune-label.clickable {
  cursor: pointer;
  color: #5a6a7a;
  transition: color 0.15s;
  border-bottom: 1px solid transparent;
}

.tune-label.clickable:hover {
  color: #7eb8f7;
  border-bottom-color: #7eb8f7;
}

.tune-label.clickable.selected {
  color: #7eb8f7;
}

.knob {
  position: relative;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #0e1015;
  border: 1px solid #2a2d33;
  cursor: grab;
  flex-shrink: 0;
}

.knob-line {
  position: absolute;
  width: 1.5px;
  height: 9px;
  background: #555;
  top: 3px;
  left: 50%;
  transform: translateX(-50%);
  border-radius: 1px;
  transition: background 0.15s;
}

.knob:hover .knob-line { background: #7eb8f7; }

/* ── Step buttons ───────────────────────────────────────────────────────────── */
#bar {
  display: flex;
  align-items: center;
  background: #171a1f;
  border-radius: 6px;
  padding: 8px 10px;
  height: 100px;
  gap: 3px;
  border: 1px solid #2a2d33;
}

.step {
  flex: 1;
  height: 82px;
  border-radius: 4px;
  position: relative;
  cursor: pointer;
  transition: filter 0.08s;
}

.step:hover { filter: brightness(1.2); }

/* Quattro gruppi cromatici — identici alla versione vanilla */
.step.g0 { background: #c83030; }
.step.g1 { background: #d07010; }
.step.g2 { background: #c8b020; }
.step.g3 { background: #c0bfb0; }

.dot {
  position: absolute;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #5a1818;
  top: 11%;
  left: 50%;
  transform: translateX(-50%);
  transition: background 0.05s, box-shadow 0.05s;
}

/* Classi di stato: applicate da render() */
.step.active { filter: brightness(1.6) saturate(1.8); outline: 1px solid rgba(255,255,255,0.4); }
.dot.on      { background: #ff4444; box-shadow: 0 0 6px rgba(255,80,80,0.7); }
.step.active .dot.on { background: #ffee44; box-shadow: 0 0 10px rgba(255,240,60,0.8); }

/* Separatori tra gruppi */
.sep {
  width: 1px;
  height: 56px;
  background: #2a2d33;
  flex-shrink: 0;
}

/* ── Oscilloscopio ──────────────────────────────────────────────────────────── */
#osc-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.osc-label {
  font-size: 0.6rem;
  letter-spacing: 0.15em;
  color: #333;
  text-transform: uppercase;
  padding-left: 2px;
}

#oscilloscope {
  width: 100%;
  height: 52px;
  background: #0c0e12;
  border-radius: 4px;
  border: 1px solid #1e2128;
  display: block;
}

/* ── Barra di stato ─────────────────────────────────────────────────────────── */
#status {
  display: flex;
  justify-content: space-between;
  font-size: 0.6rem;
  color: #333;
  letter-spacing: 0.07em;
  padding: 0 2px;
}

.status-led {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #1c1f25;
  display: inline-block;
  margin-right: 4px;
  vertical-align: middle;
  transition: background 0.1s;
}

.status-led.active {
  background: #4aff88;
  box-shadow: 0 0 4px rgba(74,255,136,0.5);
}

/* ── Panel informativo (nuovo nella versione Module Pattern) ─────────────────── */
#info-panel {
  margin-top: 18px;
  max-width: 860px;
  width: 100%;
  border: 1px solid #2e3138;
  border-radius: 8px;
  padding: 14px 18px;
  font-size: 0.7rem;
  color: #556;
  line-height: 1.7;
}

#info-panel .info-title {
  font-size: 0.65rem;
  letter-spacing: 0.2em;
  color: #7eb8f7;
  text-transform: uppercase;
  margin-bottom: 6px;
}

#info-panel code {
  color: #aaa;
  background: #1a1d22;
  padding: 1px 4px;
  border-radius: 3px;
  font-size: 0.68rem;
}
</style>
</head>

<body>

<header class="page-header">
  <h1>Drum Machine</h1>
  <div class="epoch">Refactoring #1 &nbsp;—&nbsp; Module Pattern &nbsp;·&nbsp; 2010–2013</div>
</header>

<div id="drum-machine">
  <div id="controls">
    <div id="controls-left">
      <button id="mute-btn" title="Toggle mute">&#128266;</button>
      <button id="play-btn">&#9654; Play</button>
      <span class="ctrl-label">BPM</span>
      <input type="range" id="bpm-range" min="60" max="200" step="1" value="120">
      <span id="bpm-val">120</span>
    </div>
    <span id="step-display">step —</span>
  </div>

  <div id="tunes"></div>
  <div id="bar"></div>

  <div id="osc-wrap">
    <span class="osc-label">Oscilloscope</span>
    <canvas id="oscilloscope"></canvas>
  </div>

  <div id="status">
    <span><span class="status-led" id="audio-led"></span>Web Audio API</span>
    <span id="status-msg">Click play to start</span>
    <span>Module Pattern &nbsp;·&nbsp; Vanilla JS &nbsp;·&nbsp; No framework</span>
  </div>
</div>

<div id="info-panel">
  <div class="info-title">Architettura — Module Pattern (IIFE + Revealing Module)</div>
  Il codice è organizzato in quattro moduli IIFE separati, ciascuno esposto sotto il namespace
  <code>DrumMachine</code>. <code>DrumMachine.Config</code> centralizza le costanti.
  <code>DrumMachine.Model</code> espone solo i metodi di accesso allo stato, non le variabili dirette.
  <code>DrumMachine.Audio</code> incapsula l'intero grafo Web Audio senza esporre i nodi interni.
  <code>DrumMachine.UI</code> gestisce DOM, render e controller.
  Clicca su un'etichetta strumento per cambiare il tipo di suono del canale.
</div>

<!--
  ═══════════════════════════════════════════════════════════════════════════════
  JAVASCRIPT — organizzato con il Module Pattern (2010-2013)

  In un progetto reale dell'epoca questi sarebbero 4 file separati:
    config.js
    model.js
    audio.js
    ui.js
  concatenati con Grunt, Makefile o a mano per il deploy.

  L'ordine degli script è critico: Config prima di tutto,
  Model dopo Config, Audio dopo Config, UI per ultima.
  ═══════════════════════════════════════════════════════════════════════════════
-->
<script>
/*
 * ─────────────────────────────────────────────────────────────────────────────
 * FILE: config.js
 *
 * Namespace globale + configurazione centralizzata.
 * Nell'epoca vanilla flat queste erano variabili sparse nel file unico.
 * Il Module Pattern le raccoglie in un oggetto frozen (Object.freeze non
 * era ancora universale nel 2010 ma il pattern concettuale era questo).
 * ─────────────────────────────────────────────────────────────────────────────
 */
var DrumMachine = DrumMachine || {};

DrumMachine.Config = (function() {

  var STEP_COUNT    = 16;
  var GROUP_SIZE    = 4;
  var DEFAULT_BPM   = 120;

  var INSTRUMENT_NAMES = [
    'Kick', 'Snare', 'Hat', 'Tom1',
    'Tom2', 'Clave', 'Cowbl', 'Shkr',
    'Clap', 'Rim', 'Cymb', 'Perc',
    'Bass1', 'Bass2', 'Lead', 'Pad'
  ];

  /* Tipi di suono disponibili per ogni canale.
   * Nel vanilla flat il tipo era implicito nel gruppo cromatico.
   * Qui ogni canale ha un tipo configurabile — chiave architetturale
   * che permette all'utente di cambiare il suono cliccando l'etichetta. */
  var SOUND_TYPES = ['kick', 'snare', 'hat', 'clap', 'tom', 'perc'];

  var STEP_COLORS = ['g0', 'g1', 'g2', 'g3'];

  return {
    STEP_COUNT:        STEP_COUNT,
    GROUP_SIZE:        GROUP_SIZE,
    DEFAULT_BPM:       DEFAULT_BPM,
    INSTRUMENT_NAMES:  INSTRUMENT_NAMES,
    SOUND_TYPES:       SOUND_TYPES,
    STEP_COLORS:       STEP_COLORS
  };

}());


/*
 * ─────────────────────────────────────────────────────────────────────────────
 * FILE: model.js
 *
 * Revealing Module Pattern applicato al Model.
 * Differenza chiave rispetto al vanilla flat:
 *   - Le variabili di stato sono private per closure
 *   - L'esterno accede solo tramite getters/setters espliciti
 *   - Il Model non sa nulla di DOM o Audio: è puro stato
 *
 * Nel vanilla flat: var selectedSteps = Array(16).fill(false);
 * Qui: nessuna variabile globale, accesso solo via DrumMachine.Model.getSteps()
 * ─────────────────────────────────────────────────────────────────────────────
 */
DrumMachine.Model = (function(Config) {

  /* ── Stato privato (non accessibile dall'esterno) ── */
  var _steps          = Array(Config.STEP_COUNT).fill(false);
  var _stepsBackup    = Array(Config.STEP_COUNT).fill(false);
  var _activeIndex    = 0;
  var _mute           = false;
  var _playing        = false;
  var _bpm            = Config.DEFAULT_BPM;

  /* Ogni canale ora ha un tipo di suono configurabile.
   * Default: distribuito per gruppo cromatico come nella versione vanilla. */
  var _soundTypes = Config.INSTRUMENT_NAMES.map(function(name, i) {
    var group = Math.floor(i / Config.GROUP_SIZE);
    return ['kick', 'snare', 'hat', 'clap'][group] || 'perc';
  });

  /* ── API pubblica (Revealing Module: si espone solo ciò che serve) ── */
  return {

    /* Lettura stato */
    getSteps: function()       { return _steps.slice(); },
    getActiveIndex: function() { return _activeIndex; },
    isMuted: function()        { return _mute; },
    isPlaying: function()      { return _playing; },
    getBpm: function()         { return _bpm; },
    getSoundType: function(i)  { return _soundTypes[i]; },

    /* Modifica stato — ogni metodo è un'azione semantica esplicita */
    toggleStep: function(index) {
      _steps[index] = !_steps[index];
    },

    advanceClock: function() {
      _activeIndex = (_activeIndex + 1) % Config.STEP_COUNT;
    },

    resetClock: function() {
      _activeIndex = -1;
    },

    setBpm: function(value) {
      _bpm = parseInt(value, 10);
    },

    setPlaying: function(value) {
      _playing = !!value;
    },

    toggleMute: function() {
      if (!_mute) {
        _stepsBackup = _steps.slice();
        _steps = Array(Config.STEP_COUNT).fill(false);
      } else {
        _steps = _stepsBackup.slice();
        _stepsBackup = Array(Config.STEP_COUNT).fill(false);
      }
      _mute = !_mute;
    },

    /* Nuovo rispetto al vanilla flat: cambio tipo di suono per canale */
    setSoundType: function(channelIndex, soundType) {
      _soundTypes[channelIndex] = soundType;
    },

    cycleSoundType: function(channelIndex) {
      var types  = Config.SOUND_TYPES;
      var current = _soundTypes[channelIndex];
      var nextIdx = (types.indexOf(current) + 1) % types.length;
      _soundTypes[channelIndex] = types[nextIdx];
      return _soundTypes[channelIndex];
    },

    isStepActive: function(index) {
      return _steps[index] === true;
    },

    /* Pattern demo iniziale */
    setDemoPattern: function() {
      [0, 4, 8, 12, 2, 6, 10, 14].forEach(function(i) {
        _steps[i] = true;
      });
    }

  };

}(DrumMachine.Config));


/*
 * ─────────────────────────────────────────────────────────────────────────────
 * FILE: audio.js
 *
 * Modulo Audio — incapsula interamente la Web Audio API.
 * Nel vanilla flat i nodi audio venivano creati inline nel controller.
 * Qui il Controller non conosce AudioContext, OscillatorNode, GainNode:
 * chiama solo DrumMachine.Audio.trigger(soundType).
 *
 * Questo è il principale vantaggio architetturale del Module Pattern
 * per la testabilità: si può sostituire DrumMachine.Audio con uno stub
 * che non produce suono, senza toccare Controller o View.
 * ─────────────────────────────────────────────────────────────────────────────
 */
DrumMachine.Audio = (function() {

  var _ctx      = null;
  var _analyser = null;
  var _analyserData = null;

  function _getCtx() {
    if (!_ctx) {
      _ctx = new AudioContext();
      _analyser = _ctx.createAnalyser();
      _analyser.fftSize = 1024;
      _analyser.connect(_ctx.destination);
      _analyserData = new Uint8Array(_analyser.frequencyBinCount);
    }
    if (_ctx.state === 'suspended') _ctx.resume();
    return _ctx;
  }

  /* Ogni tipo di suono è una funzione privata separata.
   * Nel vanilla flat era un unico if/else sul gruppo numerico. */

  function _kick() {
    var c = _getCtx(), now = c.currentTime;
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(50, now + 0.15);
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.9, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(g); g.connect(_analyser);
    osc.start(now); osc.stop(now + 0.4);
  }

  function _snare() {
    var c = _getCtx(), now = c.currentTime;
    var bufLen = c.sampleRate * 0.15;
    var buf = c.createBuffer(1, bufLen, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    var src = c.createBufferSource(), ng = c.createGain();
    src.buffer = buf;
    ng.gain.setValueAtTime(0.8, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    var osc = c.createOscillator(), og = c.createGain();
    osc.type = 'triangle'; osc.frequency.value = 180;
    og.gain.setValueAtTime(0.5, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    src.connect(ng); ng.connect(_analyser);
    osc.connect(og); og.connect(_analyser);
    src.start(now); src.stop(now + 0.2);
    osc.start(now); osc.stop(now + 0.1);
  }

  function _hat() {
    var c = _getCtx(), now = c.currentTime;
    var len = c.sampleRate * 0.05;
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var src = c.createBufferSource();
    src.buffer = buf;
    var filt = c.createBiquadFilter();
    filt.type = 'highpass'; filt.frequency.value = 7000;
    var g = c.createGain();
    g.gain.setValueAtTime(0.7, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    src.connect(filt); filt.connect(g); g.connect(_analyser);
    src.start(now); src.stop(now + 0.06);
  }

  function _clap() {
    var c = _getCtx(), now = c.currentTime;
    for (var k = 0; k < 3; k++) {
      var offset = k * 0.012;
      var len = c.sampleRate * 0.04;
      var buf = c.createBuffer(1, len, c.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var src = c.createBufferSource(); src.buffer = buf;
      var filt = c.createBiquadFilter();
      filt.type = 'bandpass'; filt.frequency.value = 1200; filt.Q.value = 0.7;
      var g = c.createGain();
      g.gain.setValueAtTime(0.5, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);
      src.connect(filt); filt.connect(g); g.connect(_analyser);
      src.start(now + offset); src.stop(now + offset + 0.12);
    }
  }

  function _tom() {
    var c = _getCtx(), now = c.currentTime;
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.2);
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.7, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g); g.connect(_analyser);
    osc.start(now); osc.stop(now + 0.35);
  }

  function _perc() {
    var c = _getCtx(), now = c.currentTime;
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = 'square'; osc.frequency.value = 800;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.4, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g); g.connect(_analyser);
    osc.start(now); osc.stop(now + 0.1);
  }

  /* Mappa tipo → funzione privata.
   * Il Controller chiama trigger(type) senza sapere nulla
   * di come il suono viene sintetizzato. */
  var _soundMap = {
    kick:  _kick,
    snare: _snare,
    hat:   _hat,
    clap:  _clap,
    tom:   _tom,
    perc:  _perc
  };

  return {

    trigger: function(soundType) {
      _getCtx();
      var fn = _soundMap[soundType] || _perc;
      fn();
    },

    isReady: function() {
      return _ctx !== null;
    },

    getAnalyserData: function() {
      if (!_analyser) return null;
      _analyser.getByteTimeDomainData(_analyserData);
      return _analyserData;
    },

    getAnalyserLength: function() {
      return _analyser ? _analyser.frequencyBinCount : 0;
    }

  };

}());


/*
 * ─────────────────────────────────────────────────────────────────────────────
 * FILE: ui.js
 *
 * Modulo UI — View + Controller.
 * Dipende da Config, Model e Audio tramite il namespace DrumMachine.
 * Nel vanilla flat tutto era mescolato in un unico blocco; qui
 * la costruzione del DOM, il render e gli event handler sono
 * organizzati in funzioni con nome e responsabilità chiara.
 *
 * La dipendenza è ancora risolta tramite il namespace globale:
 * DrumMachine.Model.toggleStep(i) — non tramite import.
 * Questo è il limite principale dell'epoca: senza un sistema di moduli
 * il grafo delle dipendenze è implicito nell'ordine dei tag <script>.
 * ─────────────────────────────────────────────────────────────────────────────
 */
DrumMachine.UI = (function(Config, Model, Audio) {

  var _clockTimer  = null;
  var _canvas      = null;
  var _ctx2d       = null;

  /* ── Costruzione DOM ──────────────────────────────────────────────────────── */

  function _buildTunes() {
    var container = document.getElementById('tunes');
    for (var i = 0; i < Config.STEP_COUNT; i++) {
      (function(idx) {
        var tune = document.createElement('div');
        tune.className = 'tune';

        var light = document.createElement('div');
        light.className = 'light';
        light.setAttribute('data-tune', idx);

        /* Label ora è cliccabile — cambia il tipo di suono del canale.
         * Questo non era possibile nella versione vanilla flat dove
         * il tipo era hardcoded nella funzione triggerSound(). */
        var label = document.createElement('div');
        label.className = 'tune-label clickable';
        label.setAttribute('data-tune', idx);
        label.textContent = Config.INSTRUMENT_NAMES[idx];
        label.title = 'Clicca per cambiare il tipo di suono';
        label.onclick = function() {
          var newType = Model.cycleSoundType(idx);
          label.textContent = newType.toUpperCase();
          label.classList.add('selected');
          setTimeout(function() { label.classList.remove('selected'); }, 400);
        };

        var knob = document.createElement('div');
        knob.className = 'knob';
        var line = document.createElement('div');
        line.className = 'knob-line';
        knob.appendChild(line);

        /* Interazione knob — drag verticale per ruotare la linea */
        (function(k, l) {
          var dragging = false, startY = 0, rot = -30;
          k.addEventListener('mousedown', function(e) {
            dragging = true; startY = e.clientY; e.preventDefault();
          });
          document.addEventListener('mousemove', function(e) {
            if (!dragging) return;
            rot = Math.max(-150, Math.min(150, rot + (startY - e.clientY)));
            startY = e.clientY;
            l.style.transform = 'translateX(-50%) rotate(' + rot + 'deg)';
          });
          document.addEventListener('mouseup', function() { dragging = false; });
        }(knob, line));

        tune.appendChild(light);
        tune.appendChild(label);
        tune.appendChild(knob);
        container.appendChild(tune);
      }(i));
    }
  }

  function _buildSteps() {
    var container = document.getElementById('bar');
    for (var g = 0; g < Config.STEP_COUNT / Config.GROUP_SIZE; g++) {
      for (var s = 0; s < Config.GROUP_SIZE; s++) {
        var idx = g * Config.GROUP_SIZE + s;
        (function(index, group) {
          var step = document.createElement('div');
          step.className = 'step ' + Config.STEP_COLORS[group];
          step.setAttribute('data-step', index);

          var dot = document.createElement('div');
          dot.className = 'dot';
          dot.setAttribute('data-step', index);
          step.appendChild(dot);

          step.onclick = function(e) {
            Audio.trigger(Model.getSoundType(index));
            Model.toggleStep(index);
            _render();
          };

          container.appendChild(step);
        }(idx, g));
      }
      if (g < 3) {
        var sep = document.createElement('div');
        sep.className = 'sep';
        container.appendChild(sep);
      }
    }
  }

  /* ── View (render) ────────────────────────────────────────────────────────── */

  /*
   * Il render() qui è strutturalmente identico alla versione vanilla flat.
   * Questo è il limite del Module Pattern: migliora l'organizzazione del codice
   * ma non cambia il meccanismo di aggiornamento del DOM. Ogni chiamata
   * riscansiona tutti gli step — stessa complessità O(n).
   * Il Virtual DOM (React, 2013) risolve esattamente questo problema.
   */
  function _render() {
    var steps      = document.querySelectorAll('.step');
    var dots       = document.querySelectorAll('.dot');
    var lights     = document.querySelectorAll('.light');
    var activeIdx  = Model.getActiveIndex();
    var stepsState = Model.getSteps();
    var playing    = Model.isPlaying();

    dots.forEach(function(dot, i) {
      dot.classList.toggle('on', stepsState[i]);
    });

    steps.forEach(function(step, i) {
      step.classList.toggle('active', i === activeIdx);
    });

    lights.forEach(function(light, i) {
      light.classList.toggle('on', i === activeIdx && playing);
    });

    var muteBtn = document.getElementById('mute-btn');
    if (Model.isMuted()) {
      muteBtn.classList.add('muted');
      muteBtn.innerHTML = '&#128263;';
    } else {
      muteBtn.classList.remove('muted');
      muteBtn.innerHTML = '&#128266;';
    }

    var display = document.getElementById('step-display');
    display.textContent = playing
      ? 'step ' + String(activeIdx + 1).padStart(2, '0')
      : 'step —';
  }

  /* ── Oscilloscopio ────────────────────────────────────────────────────────── */

  function _drawOscilloscope() {
    requestAnimationFrame(_drawOscilloscope);
    if (!_canvas || !_ctx2d) return;
    var w = _canvas.width, h = _canvas.height;
    _ctx2d.clearRect(0, 0, w, h);

    var data = Audio.getAnalyserData();
    if (!data) {
      _ctx2d.strokeStyle = '#1a2a1a';
      _ctx2d.lineWidth = 1;
      _ctx2d.beginPath();
      _ctx2d.moveTo(0, h / 2);
      _ctx2d.lineTo(w, h / 2);
      _ctx2d.stroke();
      return;
    }

    var len = Audio.getAnalyserLength();
    _ctx2d.strokeStyle = '#4aff88';
    _ctx2d.lineWidth = 1.2;
    _ctx2d.beginPath();
    for (var i = 0; i < len; i++) {
      var x = (i / len) * w;
      var y = ((data[i] - 128) / 128) * (h / 2) + h / 2;
      if (i === 0) _ctx2d.moveTo(x, y);
      else _ctx2d.lineTo(x, y);
    }
    _ctx2d.stroke();
  }

  /* ── Controller ───────────────────────────────────────────────────────────── */

  function _clock() {
    Model.advanceClock();
    var idx = Model.getActiveIndex();
    if (!Model.isMuted() && Model.isStepActive(idx)) {
      Audio.trigger(Model.getSoundType(idx));
    }
    _render();
  }

  function _getBeatMs() {
    return Math.round(60000 / Model.getBpm());
  }

  function _attachEvents() {

    document.getElementById('play-btn').onclick = function() {
      var btn = this;
      if (Model.isPlaying()) {
        clearInterval(_clockTimer);
        _clockTimer = null;
        Model.setPlaying(false);
        Model.resetClock();
        btn.textContent = '\u25B6 Play';
        btn.classList.remove('playing');
        document.getElementById('status-msg').textContent = 'Stopped';
      } else {
        Model.setPlaying(true);
        _clockTimer = setInterval(_clock, _getBeatMs());
        btn.innerHTML = '&#9632; Stop';
        btn.classList.add('playing');
        document.getElementById('audio-led').classList.add('active');
        document.getElementById('status-msg').textContent =
          'Playing at ' + Model.getBpm() + ' BPM';
      }
      _render();
    };

    document.getElementById('bpm-range').oninput = function() {
      Model.setBpm(this.value);
      document.getElementById('bpm-val').textContent = this.value;
      if (Model.isPlaying()) {
        clearInterval(_clockTimer);
        _clockTimer = setInterval(_clock, _getBeatMs());
        document.getElementById('status-msg').textContent =
          'Playing at ' + Model.getBpm() + ' BPM';
      }
    };

    document.getElementById('mute-btn').onclick = function() {
      Model.toggleMute();
      _render();
    };
  }

  /* ── Init ─────────────────────────────────────────────────────────────────── */

  function init() {
    _buildTunes();
    _buildSteps();
    _attachEvents();

    _canvas = document.getElementById('oscilloscope');
    _ctx2d  = _canvas.getContext('2d');

    (function _resizeCanvas() {
      _canvas.width  = _canvas.offsetWidth;
      _canvas.height = _canvas.offsetHeight;
    }());
    window.addEventListener('resize', function() {
      _canvas.width  = _canvas.offsetWidth;
      _canvas.height = _canvas.offsetHeight;
    });

    Model.setDemoPattern();
    _render();
    _drawOscilloscope();
  }

  return { init: init };

}(DrumMachine.Config, DrumMachine.Model, DrumMachine.Audio));


/*
 * ─────────────────────────────────────────────────────────────────────────────
 * ENTRY POINT
 *
 * Nel 2010-2013 si usava window.onload o jQuery(document).ready().
 * Qui si usa DOMContentLoaded che era già ampiamente supportato.
 * L'unica chiamata pubblica: DrumMachine.UI.init().
 * Tutto il resto è incapsulato nei moduli.
 * ─────────────────────────────────────────────────────────────────────────────
 */
document.addEventListener('DOMContentLoaded', function() {
  DrumMachine.UI.init();
});