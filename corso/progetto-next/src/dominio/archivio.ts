import { leggiBrano } from './brano.ts';
import type { Brano } from './tipi.ts';

/* Una voce per ritmo: aprire o modificare una pagina non tocca ciò che è salvato nelle altre. */
const chiave = (ritmo: string) => `drum-machine/brano/v1/${ritmo}`;

/*
 * localStorage può mancare, essere pieno o vietato. Le versioni che non è riuscito a salvare restano qui
 * fino alla chiusura del documento: cambiando pagina App si smonta, e la sua copia sparisce.
 */
const nonSalvati = new Map<string, string>();

export function caricaBrano(ritmo: string): Brano | null {
  try {
    const testo = nonSalvati.get(ritmo) ?? localStorage.getItem(chiave(ritmo));
    return testo === null ? null : leggiBrano(JSON.parse(testo));
  } catch {
    return null;
  }
}

export function salvaBrano(ritmo: string, brano: Brano): void {
  const testo = JSON.stringify(brano);
  try {
    localStorage.setItem(chiave(ritmo), testo);
    nonSalvati.delete(ritmo);
  } catch {
    nonSalvati.set(ritmo, testo);
  }
}
