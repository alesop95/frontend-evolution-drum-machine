import { riduci } from './riduttore.ts';
import { NOMI_PATTERN, type Azione, type Brano, type NomePattern, type Voce } from './tipi.ts';

/*
 * Annulla e ripeti costano poche righe perché ogni stato passato è ancora intatto: conservarlo
 * significa conservare un riferimento, e gli stati consecutivi condividono le tracce non toccate.
 */
export interface Storia {
  readonly passato: readonly Brano[];
  readonly presente: Brano;
  readonly futuro: readonly Brano[];
  /* L'ultima modifica continua, per esempio il trascinamento di un cursore. */
  readonly gesto: Gesto | null;
  /*
   * Il pattern mostrato, a cui vanno le modifiche. Sta qui e non nel brano: guardarne un altro non è una
   * modifica, quindi non si salva, non si condivide e non si annulla.
   */
  readonly pattern: NomePattern;
}

export type Gesto = 'brano/bpm' | 'brano/swing' | `traccia/volume:${Voce}`;

export type AzioneStoria =
  | Azione
  | { readonly tipo: 'annulla' }
  | { readonly tipo: 'ripeti' }
  | { readonly tipo: 'pattern/mostra'; readonly pattern: NomePattern }
  /*
   * Un cursore è stato lasciato: la sua prossima modifica è una voce nuova. Dice quale, perché passando
   * da un cursore all'altro il primo perde il focus quando il secondo ha già cominciato a muoversi.
   */
  | { readonly tipo: 'gesto/fine'; readonly gesto: Gesto };

export const PROFONDITA = 100;

export const nuovaStoria = (presente: Brano): Storia =>
  ({ passato: [], presente, futuro: [], gesto: null, pattern: presente.sequenza[0] });

export function riduciStoria(storia: Storia, azione: AzioneStoria): Storia {
  const { passato, presente, futuro } = storia;

  if (azione.tipo === 'annulla') {
    const precedente = passato.at(-1);
    if (!precedente) return storia;
    const pattern = daMostrare(storia, precedente);
    return { passato: passato.slice(0, -1), presente: precedente, futuro: [presente, ...futuro], gesto: null, pattern };
  }
  if (azione.tipo === 'ripeti') {
    const [successivo, ...resto] = futuro;
    if (!successivo) return storia;
    const pattern = daMostrare(storia, successivo);
    return { passato: [...passato, presente], presente: successivo, futuro: resto, gesto: null, pattern };
  }
  if (azione.tipo === 'pattern/mostra') return { ...storia, pattern: azione.pattern, gesto: null };

  if (azione.tipo === 'gesto/fine') return storia.gesto === azione.gesto ? { ...storia, gesto: null } : storia;

  const nuovo = riduci(presente, azione, storia.pattern);
  if (nuovo === presente) return storia;

  // Trascinare un cursore produce decine di azioni: contano come una sola voce da annullare.
  const gesto = gestoDi(azione);
  if (gesto !== null && gesto === storia.gesto) return { ...storia, presente: nuovo, futuro: [] };
  const pattern = azione.tipo === 'brano/carica' ? nuovo.sequenza[0] : storia.pattern;
  return { passato: [...passato, presente].slice(-PROFONDITA), presente: nuovo, futuro: [], gesto, pattern };
}

/* Annulla può riguardare un pattern che non si vede: se quello mostrato non cambia, si passa a quello che cambia. */
function daMostrare({ presente, pattern }: Storia, prossimo: Brano): NomePattern {
  // Il contenuto e non il riferimento: in un brano riletto anche due pattern vuoti sono oggetti diversi.
  const cambia = (nome: NomePattern) => JSON.stringify(presente.pattern[nome]) !== JSON.stringify(prossimo.pattern[nome]);
  return cambia(pattern) ? pattern : NOMI_PATTERN.find(cambia) ?? pattern;
}

function gestoDi(azione: Azione): Gesto | null {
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
