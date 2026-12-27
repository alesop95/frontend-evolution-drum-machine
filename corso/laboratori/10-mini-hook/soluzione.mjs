/*
 * Laboratorio 10 - Un mini useState / useRef / useEffect / useMemo.
 * Soluzione.
 *
 * Un componente è una funzione (props, hook) => uscita, dove `hook`
 * contiene le quattro funzioni. Lo stato vive nelle celle dell'istanza,
 * associate alle chiamate per ordine.
 */

/**
 * true se l'effetto va rieseguito.
 *  - `dopo` undefined (nessun elenco): sempre;
 *  - `prima` undefined (primo giro): sempre;
 *  - altrimenti confronto elemento per elemento con Object.is.
 */
export function dipendenzeCambiate(prima, dopo) {
  if (prima === undefined || dopo === undefined) return true;
  return prima.length !== dopo.length || dopo.some((valore, i) => !Object.is(valore, prima[i]));
}

/**
 * Crea un'istanza del componente.
 *
 *  - render(props): esegue il componente, poi gli effetti, e restituisce l'uscita;
 *  - flush(): se c'è stato in coda, nuovo render con le ultime props;
 *    restituisce l'ultima uscita;
 *  - smonta(): esegue le pulizie rimaste.
 *
 * Con { severo: true } ogni aggiornatore viene chiamato due volte sullo
 * stesso valore e si tiene un solo risultato, come StrictMode in sviluppo.
 */
export function creaIstanza(componente, { severo = false } = {}) {
  const celle = [];
  let cursore = 0;
  let primoRender = true;
  let sporca = false;
  let ultimeProps;
  let uscita;

  /** Cella corrente; al primo render la crea con `iniziale()`. */
  function prossimaCella(iniziale) {
    if (primoRender) celle.push(iniziale());
    else if (cursore >= celle.length) throw new Error('Sono stati chiamati più hook del render precedente');
    return celle[cursore++];
  }

  const hook = {
    /* ---- Esercizio A: stato, ref, effetti ------------------------------ */

    /**
     * [valore, imposta]. `iniziale` può essere una funzione (chiamata una
     * volta). imposta(x) accoda e marca l'istanza come sporca, senza
     * cambiare il valore già letto da questo render. La coda si smaltisce
     * qui, al render successivo: una funzione riceve il valore più recente.
     * `imposta` è la stessa funzione a ogni render.
     */
    useState(iniziale) {
      const cella = prossimaCella(() => {
        const nuova = { valore: typeof iniziale === 'function' ? iniziale() : iniziale, coda: [] };
        nuova.imposta = (azione) => {
          nuova.coda.push(azione);
          sporca = true;
        };
        return nuova;
      });
      const coda = cella.coda;
      cella.coda = [];
      for (const azione of coda) {
        if (typeof azione === 'function') {
          const precedente = cella.valore;
          cella.valore = azione(precedente);
          if (severo) azione(precedente);
        } else cella.valore = azione;
      }
      return [cella.valore, cella.imposta];
    },

    /** { current } stabile fra i render; cambiarlo non provoca render. */
    useRef(iniziale) {
      return prossimaCella(() => ({ current: iniziale }));
    },

    /** Registra l'effetto; NON lo esegue durante il render. */
    useEffect(prepara, dipendenze) {
      const cella = prossimaCella(() => ({ effetto: true, dipendenze: undefined, pulizia: undefined }));
      cella.daEseguire = dipendenzeCambiate(cella.dipendenze, dipendenze);
      cella.prepara = prepara;
      cella.dipendenze = dipendenze;
    },

    /* ---- Esercizio B: memoria fra i render ----------------------------- */

    /**
     * Restituisce il risultato di calcola(), rieseguendolo DURANTE il render
     * solo se cambia una dipendenza. useCallback(f, dip) è
     * useMemo(() => f, dip).
     */
    useMemo(calcola, dipendenze) {
      const cella = prossimaCella(() => ({ memo: undefined, dipendenze: undefined }));
      if (dipendenzeCambiate(cella.dipendenze, dipendenze)) cella.memo = calcola();
      cella.dipendenze = dipendenze;
      return cella.memo;
    },
  };

  /** Prima tutte le pulizie degli effetti da rieseguire, poi tutte le preparazioni. */
  function eseguiEffetti() {
    const daEseguire = celle.filter((cella) => cella.effetto && cella.daEseguire);
    for (const cella of daEseguire) {
      cella.pulizia?.();
      cella.pulizia = undefined;
    }
    for (const cella of daEseguire) {
      cella.daEseguire = false;
      cella.pulizia = cella.prepara();
    }
  }

  function render(props = {}) {
    ultimeProps = props;
    cursore = 0;
    sporca = false;
    uscita = componente(props, hook);
    if (!primoRender && cursore !== celle.length) throw new Error('Sono stati chiamati meno hook del render precedente');
    primoRender = false;
    eseguiEffetti();
    return uscita;
  }

  return {
    render,
    flush: () => (sporca ? render(ultimeProps) : uscita),
    smonta() {
      for (const cella of celle) {
        if (!cella.effetto) continue;
        cella.pulizia?.();
        cella.pulizia = undefined;
      }
    },
  };
}
