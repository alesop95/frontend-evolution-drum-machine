import { riduci } from './riduttore.ts';
import type { Azione, Brano } from './tipi.ts';

/*
 * Annulla e ripeti costano poche righe perché ogni stato passato è ancora intatto: conservarlo
 * significa conservare un riferimento, e gli stati consecutivi condividono le tracce non toccate.
 */
export interface Storia {
  readonly passato: readonly Brano[];
  readonly presente: Brano;
  readonly futuro: readonly Brano[];
  /* Chiave dell'ultima modifica continua, per esempio il trascinamento di un cursore. */
  readonly gesto: string | null;
}

export type AzioneStoria = Azione | { readonly tipo: 'annulla' } | { readonly tipo: 'ripeti' }
  /* Ricomincia da un brano riaperto: a differenza di brano/carica non lascia nulla da annullare. */
  | { readonly tipo: 'apri'; readonly brano: Brano };

export const PROFONDITA = 100;

export const nuovaStoria = (presente: Brano): Storia =>
  ({ passato: [], presente, futuro: [], gesto: null });

export function riduciStoria(storia: Storia, azione: AzioneStoria): Storia {
  const { passato, presente, futuro } = storia;

  if (azione.tipo === 'apri') return nuovaStoria(azione.brano);
  if (azione.tipo === 'annulla') {
    const precedente = passato.at(-1);
    if (!precedente) return storia;
    return { passato: passato.slice(0, -1), presente: precedente, futuro: [presente, ...futuro], gesto: null };
  }
  if (azione.tipo === 'ripeti') {
    const [successivo, ...resto] = futuro;
    if (!successivo) return storia;
    return { passato: [...passato, presente], presente: successivo, futuro: resto, gesto: null };
  }

  const nuovo = riduci(presente, azione);
  if (nuovo === presente) return storia;

  // Trascinare un cursore produce decine di azioni: contano come una sola voce da annullare.
  const gesto = gestoDi(azione);
  if (gesto !== null && gesto === storia.gesto) return { ...storia, presente: nuovo, futuro: [] };
  return { passato: [...passato, presente].slice(-PROFONDITA), presente: nuovo, futuro: [], gesto };
}

function gestoDi(azione: Azione): string | null {
  switch (azione.tipo) {
    case 'brano/bpm':
    case 'brano/swing':
      return azione.tipo;
    case 'traccia/volume':
      return `${azione.tipo}:${azione.voce}`;
    default:
      return null;
  }
}
