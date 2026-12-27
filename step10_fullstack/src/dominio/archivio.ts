import { schemaBrano } from '../../condiviso/schema.ts';
import type { Brano } from './tipi.ts';

const CHIAVE = 'drum-machine/brano/v1';

/*
 * La bozza sta in memoria e, se il browser lo permette, in localStorage. La copia in memoria serve
 * quando l'archivio è vietato o pieno: passare a un ritmo e tornare indietro non deve perderla.
 */
export interface Bozza {
  leggi: () => Brano;
  salva: (brano: Brano) => void;
}

export function creaBozza(predefinito: Brano): Bozza {
  let corrente = daArchivio() ?? predefinito;
  return {
    leggi: () => corrente,
    salva: (brano) => {
      corrente = brano;
      try {
        localStorage.setItem(CHIAVE, JSON.stringify(brano));
      } catch {
        // Nessun rimedio utile: la bozza resta in memoria fino alla chiusura della pagina.
      }
    },
  };
}

/* La tappa 9 controllava i campi a mano. Qui lo fa lo schema che usa anche il server. */
export function leggiBrano(dato: unknown): Brano | null {
  const esito = schemaBrano.safeParse(dato);
  return esito.success ? esito.data : null;
}

function daArchivio(): Brano | null {
  try {
    const testo = localStorage.getItem(CHIAVE);
    return testo === null ? null : leggiBrano(JSON.parse(testo));
  } catch {
    return null;
  }
}
