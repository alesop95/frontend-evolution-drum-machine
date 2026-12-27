/*
 * Laboratorio 12 - Cache stale-while-revalidate con orologio iniettato.
 * Esercizio: completa i corpi segnati con TODO.
 */

/* ---- Esercizio A: la cache ---------------------------------------------- */

/**
 * creaCache({ carica, adesso, durata })
 *   carica(chiave)  funzione asincrona che produce il valore
 *   adesso()        ora corrente in millisecondi
 *   durata          per quanti millisecondi un valore resta fresco
 *
 * Nessun setTimeout: come in ISR, è una lettura a scoprire che il valore
 * è scaduto. Se nessuno legge, niente viene rigenerato.
 */
export function creaCache({ carica, adesso, durata }) {
  /** chiave -> { valore, natoA, scaduto } */
  const voci = new Map();
  /** chiave -> promessa del caricamento in corso */
  const inCorso = new Map();
  /** chiave -> quante volte è stata invalidata */
  const versioni = new Map();

  /**
   * Avvia un caricamento, o restituisce quello già in corso per la chiave.
   * A buon fine salva { valore, natoA: adesso(), scaduto }. `scaduto` è
   * true se la chiave è stata invalidata mentre si caricava. In ogni caso
   * il caricamento va tolto da inCorso quando finisce.
   */
  function rigenera(chiave) {
    // TODO
  }

  return {
    /**
     * Restituisce { valore, stato }:
     *  - 'assente': nessuna voce, si aspetta il caricamento (l'errore si propaga);
     *  - 'fresco':  età < durata e non scaduta, nessun caricamento;
     *  - 'stantio': si restituisce SUBITO il vecchio valore e si rigenera in
     *    background; un errore lì non tocca chi legge e conserva la voce.
     */
    async leggi(chiave) {
      // TODO
    },

    /** Marca la voce come scaduta senza cancellarla, e aggiorna versioni. */
    invalida(chiave) {
      // TODO
    },

    /** Per le prove: aspetta che finiscano i caricamenti in corso. */
    async quiete() {
      await Promise.allSettled([...inCorso.values()]);
    },
  };
}

/* ---- Esercizio B: la stessa regola nell'intestazione HTTP ---------------- */

/**
 * Che cosa può fare una cache condivisa (CDN) con una risposta di `eta`
 * secondi, dato il suo Cache-Control?
 *  - 'fresca':  si serve senza contattare l'origine;
 *  - 'stantia': si serve e intanto si rivalida;
 *  - 'scaduta': prima si contatta l'origine;
 *  - 'vietata': non si conserva (no-store o private).
 *
 * La durata è s-maxage, oppure max-age se manca, oppure 0. Una risposta è
 * fresca se durata > eta. La finestra stantia dura altri
 * stale-while-revalidate secondi. no-cache rende la risposta sempre
 * 'scaduta'. I nomi non distinguono le maiuscole.
 */
export function valutaCacheControl(intestazione, eta) {
  // TODO
}
