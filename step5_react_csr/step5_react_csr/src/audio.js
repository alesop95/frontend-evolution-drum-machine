/*
 * src/audio.js
 *
 * Il modulo Audio non diventa un componente React: è un servizio
 * imperativo che vive fuori dall'albero dei componenti.
 * React gestisce la UI dichiarativa; la Web Audio API rimane
 * imperativa per natura — i nodi audio non sono "vista" di uno stato.
 *
 * useAudio (src/hooks/useAudio.js) è il ponte tra React e questo modulo:
 * fornisce ai componenti un'interfaccia hooks-based senza esporre
 * direttamente AudioContext o GainNode.
 */

class AudioEngine {
  constructor() {
    this._ctx = null; this._analyser = null; this._buf = null;
    this._map = null;
  }

  _init() {
    if (this._ctx) return;
    this._ctx      = new AudioContext();
    this._analyser = this._ctx.createAnalyser();
    this._analyser.fftSize = 1024;
    this._analyser.connect(this._ctx.destination);
    this._buf = new Uint8Array(this._analyser.frequencyBinCount);
    this._map = {
      kick:  () => this._kick(),
      snare: () => this._snare(),
      hat:   () => this._hat(),
      clap:  () => this._clap(),
      tom:   () => this._tom(),
      perc:  () => this._perc(),
    };
  }

  _ctx_() {
    this._init();
    if (this._ctx.state === 'suspended') this._ctx.resume();
    return this._ctx;
  }

  _kick() {
    const c = this._ctx_(), t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.15);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.9, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g); g.connect(this._analyser);
    o.start(t); o.stop(t + 0.4);
  }

  _snare() {
    const c = this._ctx_(), t = c.currentTime;
    const len = c.sampleRate * 0.15, buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.8, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    const o = c.createOscillator(), og = c.createGain();
    o.type = 'triangle'; o.frequency.value = 180;
    og.gain.setValueAtTime(0.5, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    src.connect(ng); ng.connect(this._analyser);
    o.connect(og); og.connect(this._analyser);
    src.start(t); src.stop(t + 0.2); o.start(t); o.stop(t + 0.1);
  }

  _hat() {
    const c = this._ctx_(), t = c.currentTime;
    const len = c.sampleRate * 0.05, buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    const g = c.createGain();
    g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    src.connect(f); f.connect(g); g.connect(this._analyser);
    src.start(t); src.stop(t + 0.06);
  }

  _clap() {
    const c = this._ctx_(), t = c.currentTime;
    for (let k = 0; k < 3; k++) {
      const off = k * 0.012, len = c.sampleRate * 0.04;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 0.7;
      const g = c.createGain();
      g.gain.setValueAtTime(0.5, t + off); g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.1);
      src.connect(f); f.connect(g); g.connect(this._analyser);
      src.start(t + off); src.stop(t + off + 0.12);
    }
  }

  _tom() {
    const c = this._ctx_(), t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.2);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.7, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); g.connect(this._analyser); o.start(t); o.stop(t + 0.35);
  }

  _perc() {
    const c = this._ctx_(), t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.value = 800;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.4, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(g); g.connect(this._analyser); o.start(t); o.stop(t + 0.1);
  }

  trigger(type) {
    this._init();
    (this._map?.[type] ?? (() => this._perc()))();
  }

  get analyser() { return this._analyser; }
  get bufferLength() { return this._analyser?.frequencyBinCount ?? 0; }

  getWaveform() {
    if (!this._analyser) return null;
    this._analyser.getByteTimeDomainData(this._buf);
    return this._buf;
  }
}

export default new AudioEngine();
