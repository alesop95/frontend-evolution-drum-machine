(function(){function r(e,n,t){function o(i,f){if(!n[i]){if(!e[i]){var c="function"==typeof require&&require;if(!f&&c)return c(i,!0);if(u)return u(i,!0);var a=new Error("Cannot find module '"+i+"'");throw a.code="MODULE_NOT_FOUND",a}var p=n[i]={exports:{}};e[i][0].call(p.exports,function(r){var n=e[i][1][r];return o(n||r)},p,p.exports,r,e,n,t)}return n[i].exports}for(var u="function"==typeof require&&require,i=0;i<t.length;i++)o(t[i]);return o}return r})()({1:[function(require,module,exports){
/*
 * src/index.js — Entry point dell'applicazione
 *
 * In CommonJS l'entry point è un modulo ordinario.
 * Non c'è nulla di speciale nella sintassi: è require() come gli altri.
 * Browserify legge questo file come punto di partenza e segue
 * ricorsivamente tutti i require() che trova, producendo dist/bundle.js.
 *
 * Questo file ha una sola responsabilità: comporre i moduli
 * e avviare l'applicazione. Non contiene logica applicativa.
 *
 * Confronto con Step 2 (AMD — js/main.js):
 *
 *   AMD:      requirejs.config({paths:{...}});
 *             require(['ui'], function(UI) { UI.init(); });
 *             // RequireJS gestisce il caricamento a runtime
 *
 *   CommonJS: var UI    = require('./modules/ui');
 *             var Audio = require('./modules/audio');
 *             document.addEventListener('DOMContentLoaded', function() {
 *               UI.init(Audio);
 *             });
 *             // Browserify gestisce il caricamento a compile time
 *
 * La differenza fondamentale: in AMD l'ordine di caricamento è
 * risolto a runtime dal browser. In CommonJS è risolto a compile time
 * da Browserify. Il bundle prodotto non ha dipendenze dinamiche:
 * è un file autonomo che il browser esegue linearmente.
 */
'use strict';

var UI    = require('./modules/ui');
var Audio = require('./modules/audio');

/*
 * DOMContentLoaded assicura che il DOM sia disponibile
 * prima che init() tenti di selezionare elementi.
 * In AMD questo era gestito implicitamente dal caricamento asincrono;
 * con il bundle sincrono è necessario esplicitarlo.
 */
document.addEventListener('DOMContentLoaded', function() {
  UI.init(Audio);
});

},{"./modules/audio":2,"./modules/ui":5}],2:[function(require,module,exports){
/*
 * src/modules/audio.js
 *
 * Il modulo Audio non ha cambiamenti funzionali rispetto agli step precedenti.
 * La differenza è esclusivamente sintattica: define([...]) → require()/module.exports.
 *
 * Nota sul testing: questo modulo non è testabile in Node.js perché
 * dipende da AudioContext, che non esiste fuori dal browser.
 * Questa è una limitazione strutturale della Web Audio API, non del pattern.
 * La soluzione è usare dependency injection nel Controller:
 * invece di require('./audio') direttamente in ui.js, si passa
 * il modulo audio come parametro a init(audioModule).
 * Questo permette di passare un mock in test senza modificare audio.js.
 * L'implementazione di questa tecnica è mostrata in ui.js.
 */
'use strict';

var _ctx      = null;
var _analyser = null;
var _buffer   = null;

function _getCtx() {
  if (!_ctx) {
    _ctx      = new AudioContext();
    _analyser = _ctx.createAnalyser();
    _analyser.fftSize = 1024;
    _analyser.connect(_ctx.destination);
    _buffer   = new Uint8Array(_analyser.frequencyBinCount);
  }
  if (_ctx.state === 'suspended') { _ctx.resume(); }
  return _ctx;
}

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
  var len = c.sampleRate * 0.15;
  var buf = c.createBuffer(1, len, c.sampleRate);
  var d = buf.getChannelData(0);
  for (var i = 0; i < len; i++) { d[i] = Math.random() * 2 - 1; }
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
  for (var i = 0; i < len; i++) { d[i] = Math.random() * 2 - 1; }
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
    var off = k * 0.012;
    var len = c.sampleRate * 0.04;
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) { d[i] = Math.random() * 2 - 1; }
    var src = c.createBufferSource(); src.buffer = buf;
    var filt = c.createBiquadFilter();
    filt.type = 'bandpass'; filt.frequency.value = 1200; filt.Q.value = 0.7;
    var g = c.createGain();
    g.gain.setValueAtTime(0.5, now + off);
    g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.1);
    src.connect(filt); filt.connect(g); g.connect(_analyser);
    src.start(now + off); src.stop(now + off + 0.12);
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

var _map = { kick: _kick, snare: _snare, hat: _hat, clap: _clap, tom: _tom, perc: _perc };

module.exports = {
  trigger: function(soundType) {
    _getCtx();
    (_map[soundType] || _perc)();
  },
  isReady:          function() { return _ctx !== null; },
  getAnalyserData:  function() {
    if (!_analyser) { return null; }
    _analyser.getByteTimeDomainData(_buffer);
    return _buffer;
  },
  getAnalyserLength: function() { return _analyser ? _analyser.frequencyBinCount : 0; }
};

},{}],3:[function(require,module,exports){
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

},{}],4:[function(require,module,exports){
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

},{"./config":3}],5:[function(require,module,exports){
/*
 * src/modules/ui.js
 *
 * Novità rispetto agli step precedenti: dependency injection esplicita.
 *
 * Invece di require('./audio') direttamente in questo file,
 * init() accetta audioModule come parametro. Chi chiama init()
 * (src/index.js) decide quale implementazione dell'audio fornire.
 *
 * In produzione:    UI.init(require('./modules/audio'))
 * In un test:       UI.init(mockAudio)   ← nessun AudioContext necessario
 *
 * Questa tecnica non era necessaria negli step precedenti perché
 * non esistevano test. La presenza del package.json e di Node.js
 * nel progetto rende i test una possibilità concreta, e il codice
 * si adatta per renderli praticabili.
 *
 * Il render() rimane O(n) — querySelectorAll + forEach.
 * Questo limite non viene ancora affrontato in questo step.
 */
'use strict';

var Config = require('./config');
var Model  = require('./model');

var _timer  = null;
var _canvas = null;
var _ctx2d  = null;
var _Audio  = null; /* impostato da init(audioModule) */

/* ── DOM construction ─────────────────────────────────────────────────────── */

function _buildTunes() {
  var container = document.getElementById('tunes');
  for (var i = 0; i < Config.STEP_COUNT; i++) {
    (function(idx) {
      var wrap  = document.createElement('div');
      wrap.className = 'tune';

      var light = document.createElement('div');
      light.className = 'light';
      light.setAttribute('data-tune', idx);

      var label = document.createElement('div');
      label.className = 'tune-label';
      label.textContent = Config.INSTRUMENT_NAMES[idx];
      label.title = 'Clicca per cambiare tipo di suono';
      label.addEventListener('click', function() {
        var newType = Model.cycleSoundType(idx);
        label.textContent = newType.toUpperCase();
        label.classList.add('selected');
        setTimeout(function() { label.classList.remove('selected'); }, 500);
      });

      var knob = document.createElement('div');
      knob.className = 'knob';
      var line = document.createElement('div');
      line.className = 'knob-line';
      knob.appendChild(line);

      (function(k, l) {
        var drag = false, sy = 0, rot = -30;
        k.addEventListener('mousedown', function(e) { drag = true; sy = e.clientY; e.preventDefault(); });
        document.addEventListener('mousemove', function(e) {
          if (!drag) { return; }
          rot = Math.max(-150, Math.min(150, rot + (sy - e.clientY)));
          sy = e.clientY;
          l.style.transform = 'translateX(-50%) rotate(' + rot + 'deg)';
        });
        document.addEventListener('mouseup', function() { drag = false; });
      }(knob, line));

      wrap.appendChild(light);
      wrap.appendChild(label);
      wrap.appendChild(knob);
      container.appendChild(wrap);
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
        step.appendChild(dot);
        step.addEventListener('click', function() {
          _Audio.trigger(Model.getSoundType(index));
          Model.toggleStep(index);
          _render();
        });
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

/* ── View ─────────────────────────────────────────────────────────────────── */

function _render() {
  var stepsState = Model.getSteps();
  var activeIdx  = Model.getActiveIndex();
  var playing    = Model.isPlaying();

  document.querySelectorAll('.dot').forEach(function(dot, i) {
    dot.classList.toggle('on', stepsState[i]);
  });
  document.querySelectorAll('.step').forEach(function(step, i) {
    step.classList.toggle('active', i === activeIdx);
  });
  document.querySelectorAll('.light').forEach(function(light, i) {
    light.classList.toggle('on', i === activeIdx && playing);
  });

  var muted   = Model.isMuted();
  var muteBtn = document.getElementById('mute-btn');
  muteBtn.classList.toggle('muted', muted);
  muteBtn.innerHTML = muted ? '&#128263;' : '&#128266;';

  document.getElementById('step-display').textContent = playing
    ? 'step ' + String(activeIdx + 1).padStart(2, '0')
    : 'step —';
}

/* ── Oscilloscope ─────────────────────────────────────────────────────────── */

function _drawOsc() {
  requestAnimationFrame(_drawOsc);
  if (!_canvas || !_ctx2d) { return; }
  var w = _canvas.width, h = _canvas.height;
  _ctx2d.clearRect(0, 0, w, h);
  var data = _Audio.getAnalyserData();
  if (!data) {
    _ctx2d.strokeStyle = '#102018'; _ctx2d.lineWidth = 1;
    _ctx2d.beginPath(); _ctx2d.moveTo(0, h / 2); _ctx2d.lineTo(w, h / 2); _ctx2d.stroke();
    return;
  }
  var len = _Audio.getAnalyserLength();
  _ctx2d.strokeStyle = '#60c8a0'; _ctx2d.lineWidth = 1.2; _ctx2d.beginPath();
  for (var i = 0; i < len; i++) {
    var x = (i / len) * w;
    var y = ((data[i] - 128) / 128) * (h / 2) + h / 2;
    if (i === 0) { _ctx2d.moveTo(x, y); } else { _ctx2d.lineTo(x, y); }
  }
  _ctx2d.stroke();
}

/* ── Controller ───────────────────────────────────────────────────────────── */

function _clock() {
  Model.advanceClock();
  var idx = Model.getActiveIndex();
  if (!Model.isMuted() && Model.isStepActive(idx)) {
    _Audio.trigger(Model.getSoundType(idx));
  }
  _render();
}

function _beatMs() { return Math.round(60000 / Model.getBpm()); }

function _attachEvents() {
  document.getElementById('play-btn').addEventListener('click', function() {
    var btn = this;
    if (Model.isPlaying()) {
      clearInterval(_timer); _timer = null;
      Model.setPlaying(false); Model.resetClock();
      btn.innerHTML = '&#9654; Play'; btn.classList.remove('playing');
      document.getElementById('status-msg').textContent = 'Stopped';
    } else {
      Model.setPlaying(true);
      _timer = setInterval(_clock, _beatMs());
      btn.innerHTML = '&#9632; Stop'; btn.classList.add('playing');
      document.getElementById('audio-led').classList.add('active');
      document.getElementById('status-msg').textContent = 'Playing at ' + Model.getBpm() + ' BPM';
    }
    _render();
  });

  document.getElementById('bpm-range').addEventListener('input', function() {
    Model.setBpm(this.value);
    document.getElementById('bpm-val').textContent = this.value;
    if (Model.isPlaying()) {
      clearInterval(_timer); _timer = setInterval(_clock, _beatMs());
      document.getElementById('status-msg').textContent = 'Playing at ' + Model.getBpm() + ' BPM';
    }
  });

  document.getElementById('mute-btn').addEventListener('click', function() {
    Model.toggleMute(); _render();
  });
}

/* ── Init — accetta audioModule come dipendenza iniettata ─────────────────── */

function init(audioModule) {
  _Audio = audioModule;

  _buildTunes();
  _buildSteps();
  _attachEvents();

  _canvas = document.getElementById('oscilloscope');
  _ctx2d  = _canvas.getContext('2d');
  function _resize() { _canvas.width = _canvas.offsetWidth; _canvas.height = _canvas.offsetHeight; }
  _resize();
  window.addEventListener('resize', _resize);

  Model.setDemoPattern();
  _render();
  _drawOsc();
}

module.exports = { init: init };

},{"./config":3,"./model":4}]},{},[1]);
