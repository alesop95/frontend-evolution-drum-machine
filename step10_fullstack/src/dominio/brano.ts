import {
  PASSI, VOCI,
  type Brano, type Intensita, type Traccia, type Voce,
} from './tipi.ts';

export const limita = (valore: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, valore));

/* 'X' accento, 'x' normale, qualunque altro carattere silenzio: un ritmo si legge a occhio. */
export function daNotazione(notazione: string): Intensita[] {
  return Array.from({ length: PASSI }, (_, i) => {
    const segno = notazione[i];
    return segno === 'X' ? 2 : segno === 'x' ? 1 : 0;
  });
}

const VOLUMI: Record<Voce, number> = {
  kick: 0.9, snare: 0.7, hat: 0.45, clap: 0.6, tom: 0.7, perc: 0.35,
};

function componi(bpm: number, swing: number, ritmi: Partial<Record<Voce, string>>): Brano {
  return {
    bpm,
    swing,
    tracce: VOCI.map((voce): Traccia => ({
      voce,
      passi: daNotazione(ritmi[voce] ?? ''),
      volume: VOLUMI[voce],
      muta: false,
    })),
  };
}

export const MODELLI = [
  {
    nome: 'Quattro quarti',
    brano: componi(120, 0, {
      kick: 'X---X---X---X---',
      hat: '--x---x---x---x-',
      clap: '----x-------x---',
    }),
  },
  {
    nome: 'Boom bap',
    brano: componi(88, 0.33, {
      kick: 'X------x--x-----',
      snare: '----X-------X---',
      hat: 'x-x-x-x-x-x-x-xx',
    }),
  },
  {
    nome: 'Clave 3-2',
    brano: componi(104, 0, {
      kick: 'X-----x-X-----x-',
      tom: '----------x-x---',
      perc: 'X--X--X---X-X---',
      hat: 'x-x-x-x-x-x-x-x-',
    }),
  },
] as const satisfies readonly { nome: string; brano: Brano }[];

export const BRANO_INIZIALE: Brano = MODELLI[0].brano;
