import { leggiBrano } from './brano.ts';
import type { Brano } from './tipi.ts';

const CHIAVE = 'drum-machine/brano/v1';

/* localStorage può mancare, essere pieno o vietato: l'applicazione funziona comunque, senza memoria. */
export function caricaBrano(): Brano | null {
  try {
    const testo = localStorage.getItem(CHIAVE);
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
