// @ts-check

/**
 * Gli stessi suoni della tappa 0, uno per gruppo di colore, programmati all'istante ricevuto.
 * @typedef {(ctx: BaseAudioContext, uscita: AudioNode, t: number) => void} Suona
 */

/** @type {WeakMap<BaseAudioContext, AudioBuffer>} */
const rumori = new WeakMap();

/** Rumore bianco generato una volta per contesto: la tappa 0 lo rifaceva a ogni colpo. @param {BaseAudioContext} ctx */
function rumoreDi(ctx) {
  let buffer = rumori.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const campioni = buffer.getChannelData(0);
    for (let i = 0; i < campioni.length; i++) campioni[i] = Math.random() * 2 - 1;
    rumori.set(ctx, buffer);
  }
  return buffer;
}

/** Parte dal picco e scende. @param {BaseAudioContext} ctx @param {number} t @param {number} picco @param {number} durata */
function discesa(ctx, t, picco, durata) {
  const nodo = ctx.createGain();
  // Fino a `t` il guadagno varrebbe 1: conta poco, perché la sorgente parte a `t`.
  nodo.gain.setValueAtTime(picco, t);
  nodo.gain.exponentialRampToValueAtTime(0.001, t + durata);
  return nodo;
}

/**
 * @param {BaseAudioContext} ctx @param {AudioNode} uscita @param {number} t
 * @param {{ picco: number, discesa: number, durata: number, filtro?: BiquadFilterOptions }} p
 */
function rumore(ctx, uscita, t, p) {
  const sorgente = new AudioBufferSourceNode(ctx, { buffer: rumoreDi(ctx) });
  const inviluppo = discesa(ctx, t, p.picco, p.discesa);
  if (p.filtro) sorgente.connect(new BiquadFilterNode(ctx, p.filtro)).connect(inviluppo);
  else sorgente.connect(inviluppo);
  inviluppo.connect(uscita);
  // Un punto di partenza casuale evita che due colpi vicini suonino identici.
  sorgente.start(t, Math.random() * 0.5, p.durata);
}

/** @type {Suona} */
function cassa(ctx, uscita, t) {
  const oscillatore = ctx.createOscillator();
  oscillatore.frequency.setValueAtTime(150, t);
  oscillatore.frequency.exponentialRampToValueAtTime(50, t + 0.15);
  const inviluppo = ctx.createGain();
  inviluppo.gain.setValueAtTime(0, t);
  inviluppo.gain.linearRampToValueAtTime(0.9, t + 0.005);
  inviluppo.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  oscillatore.connect(inviluppo).connect(uscita);
  oscillatore.start(t);
  oscillatore.stop(t + 0.4);
}

/** @type {Suona} */
function rullante(ctx, uscita, t) {
  rumore(ctx, uscita, t, { picco: 0.8, discesa: 0.18, durata: 0.15 });
  const oscillatore = new OscillatorNode(ctx, { type: 'triangle', frequency: 180 });
  oscillatore.connect(discesa(ctx, t, 0.5, 0.06)).connect(uscita);
  oscillatore.start(t);
  oscillatore.stop(t + 0.1);
}

/** @type {Suona} */
function piatto(ctx, uscita, t) {
  rumore(ctx, uscita, t, { picco: 0.7, discesa: 0.05, durata: 0.05, filtro: { type: 'highpass', frequency: 7000 } });
}

/** @type {Suona} */
function battito(ctx, uscita, t) {
  for (const ritardo of [0, 0.012, 0.024]) {
    rumore(ctx, uscita, t + ritardo, {
      picco: 0.5, discesa: 0.1, durata: 0.04, filtro: { type: 'bandpass', frequency: 1200, Q: 0.7 },
    });
  }
}

const VOCI = [cassa, rullante, piatto, battito];

/** @param {number} passo @param {BaseAudioContext} ctx @param {AudioNode} uscita @param {number} t */
export function suona(passo, ctx, uscita, t) {
  VOCI[Math.floor(passo / 4)]?.(ctx, uscita, t);
}
