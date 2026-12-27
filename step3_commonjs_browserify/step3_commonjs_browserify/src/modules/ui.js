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
