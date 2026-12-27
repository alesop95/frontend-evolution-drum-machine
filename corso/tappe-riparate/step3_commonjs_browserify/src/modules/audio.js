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
