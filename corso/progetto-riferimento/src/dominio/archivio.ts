import { leggiBrano } from './brano.ts';
import type { Brano } from './tipi.ts';

const CHIAVE = 'drum-machine/brano/v2';
/* Il formato con un pattern solo. Si legge e non si riscrive: una pagina rimasta alla versione prima lo ritrova. */
const CHIAVE_V1 = 'drum-machine/brano/v1';

/* localStorage può mancare, essere pieno o vietato: l'applicazione funziona comunque, senza memoria. */
export const caricaBrano = (): Brano | null => leggi(CHIAVE) ?? leggi(CHIAVE_V1);

function leggi(chiave: string): Brano | null {
  try {
    const testo = localStorage.getItem(chiave);
    return testo === null ? null : leggiBrano(JSON.parse(testo));
  } catch {
    return null;
  }
}

export function salvaBrano(brano: Brano): void {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify(brano));
  } catch {
    // Nessun rimedio utile: il brano resta in memoria fino alla chiusura della pagina.
  }
}
