import { PASSI, PASSI_PER_BATTITO, type Brano, type Pattern, type Voce } from '../dominio/tipi.ts';

/* Prossimo passo da pianificare e suo istante sulla griglia dritta, in secondi del clock audio. */
export interface Cursore {
  /* Indice nella sequenza dei pattern. */
  readonly posizione: number;
  readonly passo: number;
  readonly tempo: number;
}

export interface Colpo {
  readonly voce: Voce;
  readonly tempo: number;
  readonly guadagno: number;
}

export interface PassoPianificato {
  readonly posizione: number;
  readonly passo: number;
  readonly tempo: number;
  readonly colpi: readonly Colpo[];
}

const GUADAGNO = { 1: 0.65, 2: 1 } as const;

export const durataPasso = (bpm: number): number => 60 / bpm / PASSI_PER_BATTITO;

/*
 * Restituisce i passi che sulla griglia dritta cadono prima di `orizzonte` (lo swing può spostarne uno
 * poco oltre) e il cursore da cui ripartire. Non conosce né AudioContext né timer: riceve il tempo
 * come numero, quindi si prova senza browser e senza attese.
 * Un passo già trascorso (scheda sospesa, thread bloccato) si salta mantenendo la griglia: suonarlo
 * in ritardo farebbe sentire una raffica di colpi arretrati.
 */
export function pianifica(
  brano: Brano, cursore: Cursore, adesso: number, orizzonte: number,
): { passi: PassoPianificato[]; cursore: Cursore } {
  const durata = durataPasso(brano.bpm);
  const passi: PassoPianificato[] = [];
  let { posizione, passo, tempo } = cursore;

  while (tempo < orizzonte) {
    // Qui e non al cambio di battuta: nel frattempo la sequenza può essersi allungata, o accorciata sotto il cursore.
    if (posizione >= brano.sequenza.length) posizione = 0;
    const effettivo = passo % 2 === 1 ? tempo + brano.swing * durata : tempo;
    if (effettivo >= adesso) {
      const pattern = brano.pattern[brano.sequenza[posizione] ?? brano.sequenza[0]];
      passi.push({ posizione, passo, tempo: effettivo, colpi: colpiDelPasso(pattern, passo, effettivo) });
    }
    passo = (passo + 1) % PASSI;
    if (passo === 0) posizione++;
    tempo += durata;
  }
  return { passi, cursore: { posizione, passo, tempo } };
}

function colpiDelPasso(pattern: Pattern, passo: number, tempo: number): Colpo[] {
  return pattern.flatMap((traccia) => {
    const intensita = traccia.passi[passo] ?? 0;
    if (traccia.muta || intensita === 0) return [];
    return [{ voce: traccia.voce, tempo, guadagno: GUADAGNO[intensita] * traccia.volume }];
  });
}
