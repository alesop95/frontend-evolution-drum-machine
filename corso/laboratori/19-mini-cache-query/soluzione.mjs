/* Laboratorio 19 - Soluzione di riferimento. */

const ordina = (_, valore) => {
  if (valore === null || typeof valore !== 'object' || Array.isArray(valore)) return valore;
  return Object.fromEntries(Object.keys(valore).sort().map((k) => [k, valore[k]]));
};

export const impronta = (chiave) => JSON.stringify(chiave, ordina);

const haPrefisso = (chiave, prefisso) =>
  prefisso.length <= chiave.length && prefisso.every((p, i) => impronta([p]) === impronta([chiave[i]]));

export function creaCacheQuery({ adesso, staleTime = 0, gcTime = 300_000 }) {
  /** impronta -> { chiave, presente, dati, aggiornatoA, scaduto, osservatori, inattivaDa, volo } */
  const voci = new Map();

  function voce(chiave) {
    const id = impronta(chiave);
    if (!voci.has(id)) {
      voci.set(id, {
        chiave, presente: false, dati: undefined, aggiornatoA: 0, scaduto: false,
        osservatori: 0, inattivaDa: adesso(), volo: null,
      });
    }
    return voci.get(id);
  }

  const fresca = (v) => v.presente && !v.scaduto && adesso() - v.aggiornatoA < staleTime;

  function scrivi(v, dati) {
    // Un dato appena arrivato comincia adesso la sua attesa, anche se nessuno lo osserva.
    Object.assign(v, { presente: true, dati, aggiornatoA: adesso(), scaduto: false, inattivaDa: adesso() });
  }

  return {
    leggi(chiave, carica) {
      const v = voce(chiave);
      if (v.volo) return v.volo.promessa;
      if (fresca(v)) return Promise.resolve(v.dati);

      const controllo = new AbortController();
      const volo = { controllo, invalidato: false, promessa: null };
      v.volo = volo;
      volo.promessa = (async () => {
        try {
          const dati = await carica({ signal: controllo.signal });
          // Il confronto di identità scarta la risposta di un volo annullato o sostituito.
          if (v.volo === volo) {
            scrivi(v, dati);
            v.scaduto = volo.invalidato;
          }
          return dati;
        } finally {
          if (v.volo === volo) Object.assign(v, { volo: null, inattivaDa: adesso() });
        }
      })();
      return volo.promessa;
    },

    dati: (chiave) => voci.get(impronta(chiave))?.dati,

    stantia(chiave) {
      const v = voci.get(impronta(chiave));
      return !v || !fresca(v);
    },

    imposta(chiave, dati) { scrivi(voce(chiave), dati); },

    rimuovi(chiave) {
      voci.get(impronta(chiave))?.volo?.controllo.abort();
      voci.delete(impronta(chiave));
    },

    annulla(chiave) {
      const v = voci.get(impronta(chiave));
      if (!v?.volo) return;
      const { controllo } = v.volo;
      Object.assign(v, { volo: null, inattivaDa: adesso() });
      controllo.abort();
    },

    invalida(prefisso) {
      for (const v of voci.values()) {
        if (!haPrefisso(v.chiave, prefisso)) continue;
        v.scaduto = true;
        if (v.volo) v.volo.invalidato = true;
      }
    },

    osserva(chiave) {
      const v = voce(chiave);
      v.osservatori += 1;
      let attivo = true;
      return () => {
        if (!attivo) return;
        attivo = false;
        v.osservatori -= 1;
        if (v.osservatori === 0) v.inattivaDa = adesso();
      };
    },

    raccogli() {
      for (const [id, v] of voci) {
        if (v.osservatori === 0 && !v.volo && adesso() - v.inattivaDa >= gcTime) voci.delete(id);
      }
    },
  };
}

export async function mutaOttimista({ cache, chiave, applica, invia }) {
  cache.annulla(chiave);
  const precedente = cache.dati(chiave);
  if (precedente !== undefined) cache.imposta(chiave, applica(precedente));
  try {
    return await invia();
  } catch (errore) {
    if (precedente !== undefined) cache.imposta(chiave, precedente);
    throw errore;
  } finally {
    cache.invalida(chiave);
  }
}

const etichette = (testo) => testo.match(/(?:W\/)?"[^"]*"/g) ?? [];
const opaca = (etichetta) => etichetta.replace(/^W\//, '');

export function valutaCondizione({ metodo, ifMatch, ifNoneMatch }, etag) {
  const lettura = metodo === 'GET' || metodo === 'HEAD';
  if (ifMatch !== undefined) {
    const passa = ifMatch.trim() === '*'
      ? etag !== null
      : etag !== null && !etag.startsWith('W/') && etichette(ifMatch).includes(etag);
    if (!passa) return 412;
  } else if (metodo === 'PUT') {
    return 428;
  }
  if (ifNoneMatch !== undefined && etag !== null) {
    const uguale = ifNoneMatch.trim() === '*' || etichette(ifNoneMatch).some((e) => opaca(e) === opaca(etag));
    if (uguale) return lettura ? 304 : 412;
  }
  return 200;
}
