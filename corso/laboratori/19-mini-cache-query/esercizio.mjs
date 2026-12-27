/*
 * Laboratorio 19 - Una mini cache di query.
 * Esercizio: completa i corpi segnati con TODO. Nessun timer: l'ora arriva da adesso().
 */

/**
 * Esercizio 1. Trasforma una chiave (un array) in testo, da usare come chiave di una Map.
 * L'ordine delle proprietà degli oggetti non conta, a ogni profondità; quello degli
 * elementi degli array sì. Le proprietà undefined equivalgono a proprietà assenti.
 * Suggerimento: il secondo argomento di JSON.stringify.
 */
export function impronta(chiave) {
  // TODO
}

/**
 * Esercizio 2. La cache.
 *   adesso()   ora corrente in millisecondi
 *   staleTime  per quanto un dato ricevuto resta fresco
 *   gcTime     per quanto si conserva una voce che nessuno osserva, contando da quando ha smesso di
 *              servire: l'ultimo distacco, oppure l'ultimo dato arrivato, scritto o non più atteso
 */
export function creaCacheQuery({ adesso, staleTime = 0, gcTime = 300_000 }) {
  return {
    /**
     * Promessa dei dati. Nell'ordine:
     * - caricamento in corso per la chiave: la stessa promessa, senza chiamare carica;
     * - dato fresco (età < staleTime e non invalidato): il dato, senza chiamare carica;
     * - altrimenti chiama subito carica({ signal }) e, a buon fine, salva il risultato.
     * Un fallimento si propaga, conserva il dato precedente e permette di riprovare.
     */
    leggi(chiave, carica) {
      // TODO
      return Promise.resolve(undefined);
    },

    /** Dato salvato, anche stantio, oppure undefined. Non carica niente. */
    dati(chiave) {
      // TODO
    },

    /** true se il dato manca o non è fresco. */
    stantia(chiave) {
      // TODO
    },

    /** Scrive il dato come se fosse appena arrivato. Non tocca un caricamento in corso. */
    imposta(chiave, dati) {
      // TODO
    },

    /** Elimina la voce e ferma l'eventuale caricamento. */
    rimuovi(chiave) {
      // TODO
    },

    /**
     * Ferma il caricamento in corso: segnala l'annullamento sul signal e, se la risposta
     * arriva lo stesso, non la scrive. Chi aveva la promessa riceve ciò che carica produce.
     * Una lettura successiva parte da capo, e la risposta vecchia non deve disturbarla.
     */
    annulla(chiave) {
      // TODO
    },

    /**
     * Marca stantie le voci la cui chiave comincia con gli elementi di prefisso, confrontati
     * per contenuto. Il dato resta leggibile. Se la voce sta caricando, la risposta partita
     * prima dell'invalidazione verrà salvata, ma resterà stantia.
     */
    invalida(prefisso) {
      // TODO
    },

    /** Dichiara un osservatore. Restituisce la funzione che lo toglie, innocua se ripetuta. */
    osserva(chiave) {
      // TODO
      return () => {};
    },

    /** Elimina le voci senza osservatori e senza caricamenti, inattive da almeno gcTime. */
    raccogli() {
      // TODO
    },
  };
}

/**
 * Esercizio 3. Aggiornamento ottimistico con ripristino.
 *   applica(dato) -> dato nuovo, senza modificare il vecchio
 *   invia()       -> promessa della scrittura sul server
 * Ferma le letture in corso, ricorda il dato, scrive subito quello nuovo, invia. Se l'invio
 * fallisce rimette il dato precedente e propaga l'errore. In ogni caso, alla fine, invalida.
 * Se il dato in cache non c'era, non si inventa niente: si invia e si invalida.
 */
export async function mutaOttimista({ cache, chiave, applica, invia }) {
  // TODO
}

/**
 * Esercizio 4. Il server valuta le precondizioni. Restituisce lo stato HTTP.
 *   etag: etichetta della versione corrente, null se la risorsa non esiste
 * - ifMatch presente: passa se una delle etichette elencate è identica a etag. Il confronto è
 *   forte: un'etichetta debole, W/"...", non passa mai. '*' passa se la risorsa esiste.
 *   Se non passa: 412.
 * - PUT senza ifMatch: 428, perché questa API pretende la precondizione.
 * - ifNoneMatch presente: il confronto è debole, cioè ignora W/. '*' combacia se la risorsa
 *   esiste. Se combacia: 304 per GET e HEAD, 412 per gli altri metodi.
 * - Altrimenti 200, cioè si procede.
 */
export function valutaCondizione({ metodo, ifMatch, ifNoneMatch }, etag) {
  // TODO
}
