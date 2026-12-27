/*
 * Laboratorio 10 - Un mini useState / useRef / useEffect / useMemo.
 * Esercizio: completa i corpi segnati con TODO.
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
  // TODO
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
      // TODO
    },

    /** { current } stabile fra i render; cambiarlo non provoca render. */
    useRef(iniziale) {
      // TODO
    },

    /** Registra l'effetto; NON lo esegue durante il render. */
    useEffect(prepara, dipendenze) {
      // TODO
    },

    /* ---- Esercizio B: memoria fra i render ----------------------------- */

    /**
     * Restituisce il risultato di calcola(), rieseguendolo DURANTE il render
     * solo se cambia una dipendenza. useCallback(f, dip) è
     * useMemo(() => f, dip).
     */
    useMemo(calcola, dipendenze) {
      // TODO
    },
  };

  /** Prima tutte le pulizie degli effetti da rieseguire, poi tutte le preparazioni. */
  function eseguiEffetti() {
    // TODO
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
      // TODO: esegui le pulizie rimaste, una volta sola
    },
  };
}
