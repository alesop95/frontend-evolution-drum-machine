/*
  Laboratorio 25 - Mini-Redux.

  Un'azione è un oggetto con un campo `type` di tipo stringa.
  Un riduttore è una funzione pura (stato, azione) => stato. Riceve `undefined` come stato alla
  prima chiamata, e deve rispondere con il proprio valore iniziale.
*/

/**
 * Esercizio 1. Restituisce { getState, dispatch, subscribe }.
 * - Alla creazione invia un'azione interna, così ogni riduttore produce il valore iniziale.
 * - `dispatch(azione)` calcola lo stato nuovo, poi avvisa gli iscritti, e restituisce l'azione.
 *   Lancia un errore se l'azione non ha un `type` di tipo stringa.
 * - Un riduttore non può chiamare `dispatch`: deve lanciare un errore. Se un riduttore lancia,
 *   lo stato resta quello di prima e il negozio continua a funzionare.
 * - `subscribe(f)` restituisce la funzione che annulla quella sola iscrizione; chiamarla due volte
 *   non ha altri effetti. Chi si iscrive o si toglie durante un avviso conta dal prossimo.
 * - Se c'è un `potenziatore`, il negozio è potenziatore(createStore)(riduttore, statoIniziale).
 *   Vale anche la forma a due argomenti: createStore(riduttore, potenziatore).
 */
export function createStore(riduttore, statoIniziale, potenziatore) {
  // DA COMPLETARE
  let stato = statoIniziale;
  return {
    getState: () => stato,
    dispatch(azione) { stato = riduttore(stato, azione); },
    subscribe: () => () => {},
  };
}

/**
 * Esercizio 2. Da { a: riduttoreA, b: riduttoreB } a un riduttore solo, con stato { a, b }.
 * - Ogni riduttore riceve soltanto la propria fetta, e l'azione.
 * - Se nessuna fetta cambia riferimento, restituisce lo stesso oggetto ricevuto. Altrimenti un
 *   oggetto nuovo: quello ricevuto non si modifica mai.
 * - Se una fetta risulta `undefined` lancia un errore che contiene il nome della chiave.
 */
export function combineReducers(riduttori) {
  // DA COMPLETARE
  return (stato = {}, azione) => {
    for (const chiave of Object.keys(riduttori)) stato[chiave] = riduttori[chiave](stato[chiave], azione);
    return stato;
  };
}

/**
 * Esercizio 3. Restituisce un potenziatore che avvolge `dispatch`.
 * Un middleware ha la forma (store) => (next) => (azione) => esito.
 * - Il primo della lista è il più esterno: vede l'azione per primo e l'esito per ultimo.
 * - `store` contiene getState e dispatch. Questo `dispatch` ripercorre la catena dall'inizio.
 * - Usare `store.dispatch` mentre la catena è ancora in costruzione lancia un errore.
 */
export function applyMiddleware(...middleware) {
  // DA COMPLETARE
  return (crea) => (riduttore, statoIniziale) => crea(riduttore, statoIniziale);
}
