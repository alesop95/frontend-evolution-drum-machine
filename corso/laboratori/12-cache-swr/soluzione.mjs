/*
 * Laboratorio 12 - Cache stale-while-revalidate con orologio iniettato.
 * Soluzione.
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
    const gia = inCorso.get(chiave);
    if (gia) return gia;
    const versione = versioni.get(chiave) ?? 0;
    // Promise.resolve().then: carica() parte dopo inCorso.set, anche se
    // lancia in modo sincrono.
    const promessa = Promise.resolve()
      .then(() => carica(chiave))
      .then((valore) => {
        voci.set(chiave, { valore, natoA: adesso(), scaduto: (versioni.get(chiave) ?? 0) !== versione });
        return valore;
      })
      .finally(() => inCorso.delete(chiave));
    inCorso.set(chiave, promessa);
    return promessa;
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
      const voce = voci.get(chiave);
      if (!voce) return { valore: await rigenera(chiave), stato: 'assente' };
      if (!voce.scaduto && adesso() - voce.natoA < durata) return { valore: voce.valore, stato: 'fresco' };
      rigenera(chiave).catch(() => {});
      return { valore: voce.valore, stato: 'stantio' };
    },

    /** Marca la voce come scaduta senza cancellarla, e aggiorna versioni. */
    invalida(chiave) {
      versioni.set(chiave, (versioni.get(chiave) ?? 0) + 1);
      const voce = voci.get(chiave);
      if (voce) voce.scaduto = true;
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
  const direttive = new Map(
    intestazione.toLowerCase().split(',').map((parte) => {
      const [nome, valore = ''] = parte.trim().split('=');
      return [nome, valore.replaceAll('"', '')];
    }),
  );
  if (direttive.has('no-store') || direttive.has('private')) return 'vietata';
  if (direttive.has('no-cache')) return 'scaduta';
  const durata = Number(direttive.get('s-maxage') ?? direttive.get('max-age') ?? 0);
  if (durata > eta) return 'fresca';
  const finestra = Number(direttive.get('stale-while-revalidate') ?? 0);
  return durata + finestra > eta ? 'stantia' : 'scaduta';
}
