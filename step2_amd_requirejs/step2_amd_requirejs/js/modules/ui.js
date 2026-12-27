/*
 * js/modules/ui.js
 *
 * define(['config', 'model', 'audio'], function(Config, Model, Audio) {...})
 *
 * Le tre dipendenze sono dichiarate nell'array e iniettate come argomenti
 * dalla factory. RequireJS garantisce che tutti e tre i moduli siano già
 * risolti prima di eseguire questa factory.
 *
 * Confronto diretto con Step 1:
 *
 *   Step 1 — il modulo UI accedeva alle dipendenze tramite namespace globale:
 *     DrumMachine.Model.toggleStep(i)
 *     DrumMachine.Audio.trigger(type)
 *
 *   Step 2 — il modulo UI riceve le dipendenze come parametri:
 *     Model.toggleStep(i)     ← Model è un parametro locale
 *     Audio.trigger(type)     ← Audio è un parametro locale
 *
 * La differenza pratica: in Step 2 è possibile passare a UI un Model
 * di test (mock) senza toccare nulla nel codice di produzione.
 * In Step 1 questo richiedeva di sovrascrivere DrumMachine.Model
 * prima di caricare la pagina — fragile e dipendente dall'ordine.
 *
 * Il render() rimane strutturalmente identico agli step precedenti.
 * AMD non cambia il meccanismo di aggiornamento del DOM: risolve
 * solo il problema delle dipendenze, non quello del rendering O(n).
 */
define(['config', 'model', 'audio'], function(Config, Model, Audio) {
  'use strict';

  var _timer  = null;
  var _canvas = null;
  var _ctx2d  = null;

  /* ── Costruzione DOM ──────────────────────────────────────────────────────── */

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
        label.setAttribute('data-tune', idx);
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

        /* Drag sul knob — identico agli step precedenti */
        (function(k, l) {
          var drag = false, sy = 0, rot = -30;
          k.addEventListener('mousedown', function(e) {
            drag = true; sy = e.clientY; e.preventDefault();
          });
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

          /*
           * addEventListener invece di .onclick.
           * Nell'era AMD/jQuery era già pratica comune usare
           * addEventListener per evitare di sovrascrivere handler
           * già registrati da altri moduli sullo stesso elemento.
           */
          step.addEventListener('click', function() {
            Audio.trigger(Model.getSoundType(index));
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

  /*
   * _render() è strutturalmente identico agli step precedenti.
   * querySelectorAll + forEach + classList.toggle — O(n).
   * Questo è il limite che la tappa successiva (ES Modules + build tool)
   * non risolve ancora, ma che prepara il terreno per risolvere:
   * con un sistema di moduli formale è possibile importare librerie
   * di rendering differenziale (come Snabbdom o Mithril)
   * senza inquinare il namespace globale.
   */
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

    var muted = Model.isMuted();
    var muteBtn = document.getElementById('mute-btn');
    muteBtn.classList.toggle('muted', muted);
    muteBtn.innerHTML = muted ? '&#128263;' : '&#128266;';

    var display = document.getElementById('step-display');
    display.textContent = playing
      ? 'step ' + String(activeIdx + 1).padStart(2, '0')
      : 'step —';
  }

  /* ── Oscilloscopio ────────────────────────────────────────────────────────── */

  function _drawOsc() {
    requestAnimationFrame(_drawOsc);
    if (!_canvas || !_ctx2d) { return; }

    var w = _canvas.width, h = _canvas.height;
    _ctx2d.clearRect(0, 0, w, h);

    var data = Audio.getAnalyserData();
    if (!data) {
      _ctx2d.strokeStyle = '#1a2010';
      _ctx2d.lineWidth = 1;
      _ctx2d.beginPath();
      _ctx2d.moveTo(0, h / 2);
      _ctx2d.lineTo(w, h / 2);
      _ctx2d.stroke();
      return;
    }

    var len = Audio.getAnalyserLength();
    _ctx2d.strokeStyle = '#f0a050';
    _ctx2d.lineWidth = 1.2;
    _ctx2d.beginPath();
    for (var i = 0; i < len; i++) {
      var x = (i / len) * w;
      var y = ((data[i] - 128) / 128) * (h / 2) + h / 2;
      if (i === 0) { _ctx2d.moveTo(x, y); }
      else         { _ctx2d.lineTo(x, y); }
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

  function _beatMs() {
    return Math.round(60000 / Model.getBpm());
  }

  function _attachEvents() {

    document.getElementById('play-btn').addEventListener('click', function() {
      var btn = this;
      if (Model.isPlaying()) {
        clearInterval(_timer);
        _timer = null;
        Model.setPlaying(false);
        Model.resetClock();
        btn.innerHTML = '&#9654; Play';
        btn.classList.remove('playing');
        document.getElementById('status-msg').textContent = 'Stopped';
      } else {
        Model.setPlaying(true);
        _timer = setInterval(_clock, _beatMs());
        btn.innerHTML = '&#9632; Stop';
        btn.classList.add('playing');
        document.getElementById('audio-led').classList.add('active');
        document.getElementById('status-msg').textContent =
          'Playing at ' + Model.getBpm() + ' BPM';
      }
      _render();
    });

    document.getElementById('bpm-range').addEventListener('input', function() {
      Model.setBpm(this.value);
      document.getElementById('bpm-val').textContent = this.value;
      if (Model.isPlaying()) {
        clearInterval(_timer);
        _timer = setInterval(_clock, _beatMs());
        document.getElementById('status-msg').textContent =
          'Playing at ' + Model.getBpm() + ' BPM';
      }
    });

    document.getElementById('mute-btn').addEventListener('click', function() {
      Model.toggleMute();
      _render();
    });
  }

  /* ── Inizializzazione ─────────────────────────────────────────────────────── */

  function init() {
    _buildTunes();
    _buildSteps();
    _attachEvents();

    _canvas = document.getElementById('oscilloscope');
    _ctx2d  = _canvas.getContext('2d');

    function _resize() {
      _canvas.width  = _canvas.offsetWidth;
      _canvas.height = _canvas.offsetHeight;
    }
    _resize();
    window.addEventListener('resize', _resize);

    Model.setDemoPattern();
    _render();
    _drawOsc();
  }

  /* AMD: il modulo espone solo init() */
  return { init: init };
});
