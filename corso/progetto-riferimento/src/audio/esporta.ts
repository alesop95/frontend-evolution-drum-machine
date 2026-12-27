import { PASSI, type Brano } from '../dominio/tipi.ts';
import { durataPasso, pianifica, type PassoPianificato } from './pianificatore.ts';
import { SINTESI } from './sintesi.ts';
import { scriviWav } from './wav.ts';

export const FREQUENZA = 48_000;

/* La voce più lunga, la cassa, finisce 0,4 secondi dopo il colpo. */
const CODA_S = 0.4;

/*
 * Il compressore guarda avanti: per abbassare un picco prima che arrivi ritarda tutto il segnale di
 * 6 ms. Dal vivo non si nota, in un file i colpi risulterebbero in ritardo sulla griglia: si tolgono.
 */
const RITARDO_COMPRESSORE_S = 0.006;

/*
 * Un giro è l'intera sequenza dei pattern. 'ciclo': un giro esatto, da ripetere. Se ne rendono due e si tiene il secondo, che comincia con le
 * code del primo: la fine del file si raccorda con l'inizio. 'coda': un giro e il suo spegnersi.
 */
export type Forma = 'ciclo' | 'coda';

export interface Piano {
  readonly passi: readonly PassoPianificato[];
  /* Parte da tenere, in secondi. */
  readonly inizio: number;
  readonly durata: number;
}

export function pianoDi(brano: Brano, forma: Forma): Piano {
  const giri = forma === 'ciclo' ? 2 : 1;
  const passo = durataPasso(brano.bpm);
  const giro = brano.sequenza.length * PASSI * passo;
  // Mezzo passo prima della fine: il pianificatore somma le durate e, con certi tempi, l'arrotondamento
  // lascia il primo passo del giro dopo appena sotto la fine esatta.
  const orizzonte = giri * giro - passo / 2;
  const { passi } = pianifica(brano, { posizione: 0, passo: 0, tempo: 0 }, 0, orizzonte);
  return forma === 'ciclo'
    ? { passi, inizio: giro, durata: giro }
    : { passi, inizio: 0, durata: giro + CODA_S };
}

/* Lo stesso grafo del motore, senza analizzatore, in un contesto che calcola invece di suonare. */
export async function rendi(brano: Brano, forma: Forma): Promise<Float32Array> {
  const { passi, inizio, durata } = pianoDi(brano, forma);
  const primo = Math.round((inizio + RITARDO_COMPRESSORE_S) * FREQUENZA);
  const quanti = Math.round(durata * FREQUENZA);

  const ctx = new OfflineAudioContext(1, primo + quanti, FREQUENZA);
  const uscita = ctx.createGain();
  uscita.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  for (const { colpi } of passi) {
    for (const colpo of colpi) SINTESI[colpo.voce](ctx, uscita, colpo.tempo, colpo.guadagno);
  }
  const reso = await ctx.startRendering();
  return reso.getChannelData(0).subarray(primo);
}

export async function esportaWav(brano: Brano, forma: Forma): Promise<Blob> {
  return new Blob([scriviWav(await rendi(brano, forma), FREQUENZA)], { type: 'audio/wav' });
}
