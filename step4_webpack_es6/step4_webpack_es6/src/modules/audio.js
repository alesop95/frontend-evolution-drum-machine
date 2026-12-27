/*
 * src/modules/audio.js — ES6 class
 *
 * La classe AudioEngine incapsula il grafo Web Audio.
 * I sintetizzatori sono metodi privati (convenzione _) della classe.
 * Il registro _soundMap associa ogni tipo di suono al proprio metodo
 * tramite arrow functions bound all'istanza nel costruttore.
 */

class AudioEngine {
  constructor() {
    this._ctx      = null;
    this._analyser = null;
    this._buffer   = null;
    this._soundMap = null;
  }

  _getCtx() {
    if (!this._ctx) {
      this._ctx      = new AudioContext();
      this._analyser = this._ctx.createAnalyser();
      this._analyser.fftSize = 1024;
      this._analyser.connect(this._ctx.destination);
      this._buffer   = new Uint8Array(this._analyser.frequencyBinCount);

      /* Arrow functions: this è catturato dalla closure della classe */
      this._soundMap = {
        kick:  () => this._kick(),
        snare: () => this._snare(),
        hat:   () => this._hat(),
        clap:  () => this._clap(),
        tom:   () => this._tom(),
        perc:  () => this._perc()
      };
    }
    if (this._ctx.state === 'suspended') this._ctx.resume();
    return this._ctx;
  }

  _kick() {
    const c = this._getCtx(), now = c.currentTime;
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(50, now + 0.15);
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.9, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(g); g.connect(this._analyser);
    osc.start(now); osc.stop(now + 0.4);
  }

  _snare() {
    const c = this._getCtx(), now = c.currentTime;
    const len = c.sampleRate * 0.15;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d   = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.8, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    const osc = c.createOscillator(), og = c.createGain();
    osc.type = 'triangle'; osc.frequency.value = 180;
    og.gain.setValueAtTime(0.5, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    src.connect(ng); ng.connect(this._analyser);
    osc.connect(og); og.connect(this._analyser);
    src.start(now); src.stop(now + 0.2);
    osc.start(now); osc.stop(now + 0.1);
  }

  _hat() {
    const c = this._getCtx(), now = c.currentTime;
    const len = c.sampleRate * 0.05;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d   = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    const filt = c.createBiquadFilter();
    filt.type = 'highpass'; filt.frequency.value = 7000;
    const g = c.createGain();
    g.gain.setValueAtTime(0.7, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    src.connect(filt); filt.connect(g); g.connect(this._analyser);
    src.start(now); src.stop(now + 0.06);
  }

  _clap() {
    const c = this._getCtx(), now = c.currentTime;
    for (let k = 0; k < 3; k++) {
      const off = k * 0.012;
      const len = c.sampleRate * 0.04;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d   = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src  = c.createBufferSource(); src.buffer = buf;
      const filt = c.createBiquadFilter();
      filt.type = 'bandpass'; filt.frequency.value = 1200; filt.Q.value = 0.7;
      const g = c.createGain();
      g.gain.setValueAtTime(0.5, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.1);
      src.connect(filt); filt.connect(g); g.connect(this._analyser);
      src.start(now + off); src.stop(now + off + 0.12);
    }
  }

  _tom() {
    const c = this._getCtx(), now = c.currentTime;
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.2);
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.7, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g); g.connect(this._analyser);
    osc.start(now); osc.stop(now + 0.35);
  }

  _perc() {
    const c = this._getCtx(), now = c.currentTime;
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = 'square'; osc.frequency.value = 800;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.4, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g); g.connect(this._analyser);
    osc.start(now); osc.stop(now + 0.1);
  }

  trigger(soundType) {
    this._getCtx();
    (this._soundMap?.[soundType] ?? (() => this._perc()))();
  }

  get ready()  { return this._ctx !== null; }

  getAnalyserData() {
    if (!this._analyser) return null;
    this._analyser.getByteTimeDomainData(this._buffer);
    return this._buffer;
  }

  get analyserLength() {
    return this._analyser?.frequencyBinCount ?? 0;
  }
}

export default new AudioEngine();
