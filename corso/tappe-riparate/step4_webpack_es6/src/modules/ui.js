/*
 * src/modules/ui.js — ES6
 *
 * Novità sintattiche ES6 usate in questo file:
 * - import con named imports e destructuring
 * - const/let (no var)
 * - Arrow functions per i callback
 * - Template literals per le stringhe con interpolazione
 * - Destructuring degli array nei forEach
 * - Optional chaining (?.) per accessi sicuri
 * - Parametri default nelle funzioni
 *
 * Il render() è ancora O(n) — querySelectorAll + forEach.
 * Questo è l'ultimo step in cui questa inefficienza è presente.
 * React (Step 5) la risolve con il Virtual DOM.
 *
 * La dipendenza da Model e Audio viene gestita tramite import diretto
 * (singleton). Non serve più la dependency injection esplicita di Step 3
 * perché con ES6 il test runner (Jest) può mockare i moduli tramite
 * il sistema di moduli stesso senza passare mock come parametri.
 */

import Model from './model.js';
import Audio from './audio.js';
import {
  STEP_COUNT,
  GROUP_SIZE,
  INSTRUMENT_NAMES,
  STEP_COLORS
} from './config.js';

let _timer  = null;
let _canvas = null;
let _ctx2d  = null;

/* ── DOM construction ─────────────────────────────────────────────────────── */

const _buildTunes = () => {
  const container = document.getElementById('tunes');

  INSTRUMENT_NAMES.forEach((name, idx) => {
    const wrap  = document.createElement('div');
    wrap.className = 'tune';

    const light = document.createElement('div');
    light.className = 'light';
    light.dataset.tune = idx;

    const label = document.createElement('div');
    label.className  = 'tune-label';
    label.textContent = name;
    label.title = 'Clicca per cambiare tipo di suono';

    label.addEventListener('click', () => {
      const newType = Model.cycleSoundType(idx);
      /* Template literal: sintassi ES6 per stringhe con interpolazione */
      label.textContent = newType.toUpperCase();
      label.classList.add('selected');
      setTimeout(() => label.classList.remove('selected'), 500);
    });

    const knob = document.createElement('div');
    knob.className = 'knob';
    const line = document.createElement('div');
    line.className = 'knob-line';
    knob.appendChild(line);

    let drag = false, sy = 0, rot = -30;
    knob.addEventListener('mousedown', e => { drag = true; sy = e.clientY; e.preventDefault(); });
    document.addEventListener('mousemove', e => {
      if (!drag) return;
      rot = Math.max(-150, Math.min(150, rot + (sy - e.clientY)));
      sy  = e.clientY;
      line.style.transform = `translateX(-50%) rotate(${rot}deg)`;
    });
    document.addEventListener('mouseup', () => { drag = false; });

    wrap.append(light, label, knob);
    container.appendChild(wrap);
  });
};

const _buildSteps = () => {
  const container = document.getElementById('bar');

  for (let g = 0; g < STEP_COUNT / GROUP_SIZE; g++) {
    for (let s = 0; s < GROUP_SIZE; s++) {
      const index = g * GROUP_SIZE + s;
      const step  = document.createElement('div');
      step.className     = `step ${STEP_COLORS[g]}`;
      step.dataset.step  = index;

      const dot = document.createElement('div');
      dot.className = 'dot';
      step.appendChild(dot);

      step.addEventListener('click', () => {
        Audio.trigger(Model.getSoundType(index));
        Model.toggleStep(index);
        _render();
      });

      container.appendChild(step);
    }

    if (g < 3) {
      const sep = document.createElement('div');
      sep.className = 'sep';
      container.appendChild(sep);
    }
  }
};

/* ── View ─────────────────────────────────────────────────────────────────── */

/*
 * _render() — ancora O(n).
 * Ogni chiamata percorre tutti gli step, tutti i dot e tutte le light.
 * Con 16 step è impercettibile; con centinaia di elementi diventerebbe
 * il collo di bottiglia principale. Il Virtual DOM di React risolve
 * questo confrontando lo stato precedente e quello nuovo e aggiornando
 * solo i nodi che effettivamente cambiano.
 */
const _render = () => {
  const stepsState = Model.steps;
  const activeIdx  = Model.activeIndex;
  const isPlaying  = Model.playing;

  document.querySelectorAll('.dot').forEach((dot, i) => {
    dot.classList.toggle('on', stepsState[i]);
  });

  document.querySelectorAll('.step').forEach((step, i) => {
    step.classList.toggle('active', i === activeIdx);
  });

  document.querySelectorAll('.light').forEach((light, i) => {
    light.classList.toggle('on', i === activeIdx && isPlaying);
  });

  const muted   = Model.muted;
  const muteBtn = document.getElementById('mute-btn');
  muteBtn.classList.toggle('muted', muted);
  muteBtn.innerHTML = muted ? '&#128263;' : '&#128266;';

  /* Template literal con operatore ternario */
  document.getElementById('step-display').textContent = isPlaying
    ? `step ${String(activeIdx + 1).padStart(2, '0')}`
    : 'step —';
};

/* ── Oscilloscope ─────────────────────────────────────────────────────────── */

const _drawOsc = () => {
  requestAnimationFrame(_drawOsc);
  if (!_canvas || !_ctx2d) return;

  const { width: w, height: h } = _canvas;
  _ctx2d.clearRect(0, 0, w, h);

  const data = Audio.getAnalyserData();
  if (!data) {
    _ctx2d.strokeStyle = '#1e1830';
    _ctx2d.lineWidth = 1;
    _ctx2d.beginPath();
    _ctx2d.moveTo(0, h / 2);
    _ctx2d.lineTo(w, h / 2);
    _ctx2d.stroke();
    return;
  }

  const len = Audio.analyserLength;
  _ctx2d.strokeStyle = '#a080f0';
  _ctx2d.lineWidth = 1.2;
  _ctx2d.beginPath();
  for (let i = 0; i < len; i++) {
    const x = (i / len) * w;
    const y = ((data[i] - 128) / 128) * (h / 2) + h / 2;
    if (i === 0) _ctx2d.moveTo(x, y);
    else         _ctx2d.lineTo(x, y);
  }
  _ctx2d.stroke();
};

/* ── Controller ───────────────────────────────────────────────────────────── */

const _clock = () => {
  Model.advanceClock();
  const idx = Model.activeIndex;
  if (!Model.muted && Model.isStepActive(idx)) {
    Audio.trigger(Model.getSoundType(idx));
  }
  _render();
};

const _beatMs = () => Math.round(60000 / Model.bpm);

const _attachEvents = () => {
  const playBtn = document.getElementById('play-btn');

  playBtn.addEventListener('click', () => {
    if (Model.playing) {
      clearInterval(_timer); _timer = null;
      Model.playing = false;
      Model.resetClock();
      playBtn.innerHTML = '&#9654; Play';
      playBtn.classList.remove('playing');
      document.getElementById('status-msg').textContent = 'Stopped';
    } else {
      Model.playing = true;
      _timer = setInterval(_clock, _beatMs());
      playBtn.innerHTML = '&#9632; Stop';
      playBtn.classList.add('playing');
      document.getElementById('audio-led').classList.add('active');
      document.getElementById('status-msg').textContent =
        `Playing at ${Model.bpm} BPM`;
    }
    _render();
  });

  document.getElementById('bpm-range').addEventListener('input', function() {
    Model.bpm = this.value;
    document.getElementById('bpm-val').textContent = this.value;
    if (Model.playing) {
      clearInterval(_timer);
      _timer = setInterval(_clock, _beatMs());
      document.getElementById('status-msg').textContent =
        `Playing at ${Model.bpm} BPM`;
    }
  });

  document.getElementById('mute-btn').addEventListener('click', () => {
    Model.toggleMute();
    _render();
  });
};

/* ── Init ─────────────────────────────────────────────────────────────────── */

export const init = () => {
  _buildTunes();
  _buildSteps();
  _attachEvents();

  _canvas = document.getElementById('oscilloscope');
  _ctx2d  = _canvas.getContext('2d');

  const resize = () => {
    _canvas.width  = _canvas.offsetWidth;
    _canvas.height = _canvas.offsetHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  Model.setDemoPattern();
  _render();
  _drawOsc();
};

/* Riparazione: senza questa dichiarazione ogni modifica ricarica la pagina.
 * Solo audio.js si sostituisce a caldo; il modello e i passi restano. */
if (module.hot) {
  module.hot.accept('./audio.js', () => {
    console.log('audio sostituito, bpm conservato:', Model.bpm);
  });
}
