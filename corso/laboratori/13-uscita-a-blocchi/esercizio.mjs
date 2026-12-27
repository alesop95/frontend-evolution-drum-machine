/*
 * Laboratorio 13 - Uscita a blocchi fuori ordine, con segnaposto.
 * Esercizio: completa i corpi segnati con TODO.
 *
 * Una pagina è una stringa oppure un elenco di parti. Ogni parte è una
 * stringa o un confine creato con sospeso(): un segnaposto da mostrare
 * subito e una promessa che darà il contenuto, a sua volta una pagina.
 *
 * Protocollo dei blocchi (oggetti, per restare leggibili):
 *   { tipo: 'guscio',    html }       il primo, sempre uno
 *   { tipo: 'contenuto', id, html }   un confine risolto
 *   { tipo: 'errore',    id }         un confine fallito
 *
 * Nell'HTML un confine in attesa si scrive così:
 *   <!--$0-->SEGNAPOSTO<!--/$0-->
 * con id numerati da 0 nell'ordine in cui vengono scritti.
 */

export function sospeso(segnaposto, promessa) {
  return { segnaposto, promessa };
}

/* ---- Esercizio A: il flusso --------------------------------------------- */

/**
 * Generatore asincrono dei blocchi. Il guscio esce senza aspettare
 * nessuna promessa; i confini escono nell'ordine in cui si risolvono, non
 * in quello in cui compaiono. Un contenuto può contenere altri confini:
 * prendono id nuovi ed escono dopo di lui. Il generatore termina quando
 * nessun confine è più in attesa. Un confine fallito non ferma gli altri.
 */
export async function* trasmetti(pagina) {
  // TODO: ogni promessa, quando si risolve, mette il suo esito in una coda che il generatore consuma.
  // Promise.race non basta: fra promesse già risolte sceglie la prima dell'elenco, non la prima arrivata.
}

/**
 * Il lato del browser: applica un blocco al documento corrente e
 * restituisce il nuovo documento.
 *  - guscio: diventa il documento;
 *  - contenuto: sostituisce il segnaposto e i suoi due marcatori;
 *  - errore: il segnaposto resta, spariscono i marcatori.
 * Se i marcatori dell'id non ci sono, lancia un Error che contiene l'id.
 */
export function applica(documento, blocco) {
  // TODO
}

/* ---- Esercizio B: che cosa può attraversare il confine -------------------- */

/**
 * Restituisce i percorsi dei valori che un componente server non può passare
 * come props a un componente client (modello ridotto delle regole di React):
 *  - ammessi: null, undefined, stringhe, numeri, booleani, bigint, Date,
 *    promesse (senza guardarci dentro), simboli creati con Symbol.for;
 *  - array, Map, Set e oggetti semplici: ammessi se lo è ciò che contengono;
 *  - non ammessi: funzioni, altri simboli, istanze di altre classi, oggetti
 *    con prototipo null.
 *
 * Percorsi: 'props.onSelect', 'props.presets[1].carica'; per Map e Set
 * l'indice conta gli elementi ('props.mappa[0]') e per una voce di Map si
 * controllano chiave e valore, segnalando la voce una volta sola.
 * I cicli non vanno seguiti all'infinito, ma un oggetto condiviso fra due
 * props va segnalato in entrambi i percorsi: `visti` contiene i soli antenati.
 */
export function nonSerializzabili(props, dove = 'props', visti = new Set()) {
  // TODO
}
