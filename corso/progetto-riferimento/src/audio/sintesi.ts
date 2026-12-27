import type { Voce } from '../dominio/tipi.ts';
import { CASSA } from './cassa.ts';

/*
 * Ogni voce costruisce i propri nodi, li programma all'istante ricevuto e se ne dimentica: i nodi
 * sorgente sono usa e getta per specifica. Il tempo arriva sempre da fuori, mai da currentTime:
 * è la differenza fra suonare adesso e suonare al momento giusto.
 */
type Suona = (ctx: BaseAudioContext, uscita: AudioNode, t: number, guadagno: number) => void;

/* Le rampe esponenziali moltiplicano: lo zero è irraggiungibile, si arriva a un valore inudibile. */
const SILENZIO = 0.0001;

const rumori = new WeakMap<BaseAudioContext, AudioBuffer>();

/* Un secondo di rumore bianco per contesto, riusato: le tappe 0-8 lo rigeneravano a ogni colpo. */
function rumoreDi(ctx: BaseAudioContext): AudioBuffer {
  let buffer = rumori.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const campioni = buffer.getChannelData(0);
    for (let i = 0; i < campioni.length; i++) campioni[i] = Math.random() * 2 - 1;
    rumori.set(ctx, buffer);
  }
  return buffer;
}

function inviluppo(ctx: BaseAudioContext, t: number, picco: number, attacco: number, durata: number): GainNode {
  const nodo = ctx.createGain();
  nodo.gain.setValueAtTime(SILENZIO, t);
  nodo.gain.linearRampToValueAtTime(Math.max(picco, SILENZIO), t + attacco);
  nodo.gain.exponentialRampToValueAtTime(SILENZIO, t + durata);
  return nodo;
}

function tono(
  ctx: BaseAudioContext, uscita: AudioNode, t: number,
  p: { forma: OscillatorType; da: number; a: number; discesa: number; picco: number; durata: number; attacco?: number },
): void {
  const oscillatore = ctx.createOscillator();
  oscillatore.type = p.forma;
  oscillatore.frequency.setValueAtTime(p.da, t);
  oscillatore.frequency.exponentialRampToValueAtTime(p.a, t + p.discesa);
  oscillatore.connect(inviluppo(ctx, t, p.picco, p.attacco ?? 0.003, p.durata)).connect(uscita);
  oscillatore.start(t);
  oscillatore.stop(t + p.durata + 0.02);
}

function rumore(
  ctx: BaseAudioContext, uscita: AudioNode, t: number,
  p: { filtro: BiquadFilterType; frequenza: number; picco: number; durata: number },
): void {
  const sorgente = ctx.createBufferSource();
  sorgente.buffer = rumoreDi(ctx);
  const filtro = ctx.createBiquadFilter();
  filtro.type = p.filtro;
  filtro.frequency.value = p.frequenza;
  sorgente.connect(filtro).connect(inviluppo(ctx, t, p.picco, 0.001, p.durata)).connect(uscita);
  // Un punto di partenza casuale evita che due colpi vicini suonino identici.
  sorgente.start(t, Math.random() * 0.5, p.durata + 0.02);
}

export const SINTESI: Record<Voce, Suona> = {
  kick: (ctx, uscita, t, g) =>
    tono(ctx, uscita, t, { ...CASSA, forma: 'sine', picco: g }),
  snare: (ctx, uscita, t, g) => {
    rumore(ctx, uscita, t, { filtro: 'highpass', frequenza: 1200, picco: g * 0.8, durata: 0.18 });
    tono(ctx, uscita, t, { forma: 'triangle', da: 210, a: 160, discesa: 0.06, picco: g * 0.5, durata: 0.09 });
  },
  hat: (ctx, uscita, t, g) =>
    rumore(ctx, uscita, t, { filtro: 'highpass', frequenza: 7000, picco: g, durata: 0.05 }),
  clap: (ctx, uscita, t, g) => {
    for (const ritardo of [0, 0.012, 0.024]) {
      rumore(ctx, uscita, t + ritardo, { filtro: 'bandpass', frequenza: 1300, picco: g, durata: 0.1 });
    }
  },
  tom: (ctx, uscita, t, g) =>
    tono(ctx, uscita, t, { forma: 'sine', da: 130, a: 70, discesa: 0.18, picco: g, durata: 0.32 }),
  perc: (ctx, uscita, t, g) =>
    tono(ctx, uscita, t, { forma: 'square', da: 820, a: 790, discesa: 0.05, picco: g * 0.6, durata: 0.07 }),
};
