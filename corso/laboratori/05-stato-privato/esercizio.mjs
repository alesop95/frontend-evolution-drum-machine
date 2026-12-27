/*
 * Laboratorio 05 - Stato privato e dipendenze dichiarate
 *
 * Completa i corpi. Le firme e le esportazioni non cambiano.
 */

/*
 * Esercizio 1 - creaModello({ canali, passi, bpm })
 *
 * Restituisce un oggetto congelato (Object.freeze) con questi metodi:
 *
 *   getGriglia()               matrice canali x passi di booleani
 *   setGriglia(griglia)        sostituisce l'intera matrice; forma diversa da
 *                              canali x passi: RangeError
 *   alterna(canale, passo)     inverte una cella; fuori dai limiti: RangeError
 *   getBpm()                   numero
 *   setBpm(valore)             accetta numeri o stringhe numeriche fra 30 e 300;
 *                              altrimenti RangeError, senza cambiare lo stato
 *   osserva(fn)                registra fn, chiamata dopo ogni cambiamento riuscito;
 *                              restituisce la funzione che annulla la registrazione,
 *                              utilizzabile anche durante un avviso senza che gli
 *                              altri osservatori perdano il loro turno
 *
 * Vincoli:
 * - la griglia iniziale è tutta spenta;
 * - nessun riferimento interno esce da getGriglia né entra da setGriglia;
 * - due modelli creati con la stessa funzione non condividono nulla;
 * - i metodi funzionano anche staccati dall'oggetto: niente this.
 */
export function creaModello({ canali = 4, passi = 16, bpm = 120 } = {}) {
  throw new Error('Esercizio 1 da completare');
}

/*
 * Esercizio 2 - installa(spazio, nome, dipendenze, fabbrica)
 *
 * Aggiunge al namespace `spazio` il modulo `nome`, costruito chiamando
 * fabbrica con i moduli elencati in `dipendenze`, nell'ordine dato.
 * Restituisce il modulo costruito.
 *
 * - Se mancano dipendenze lancia un Error il cui messaggio contiene il nome del
 *   modulo e i nomi di tutte le dipendenze mancanti; fabbrica non viene chiamata.
 * - I nomi ereditati da Object.prototype non contano come moduli.
 * - Se `nome` esiste già lancia un Error e non sovrascrive nulla.
 * - La proprietà installata è enumerabile ma non riassegnabile.
 */
export function installa(spazio, nome, dipendenze, fabbrica) {
  throw new Error('Esercizio 2 da completare');
}
