/*
  Laboratorio 01 - Dal nodo al testo, dalle regole alla dichiarazione vincente.

  I nodi di questo laboratorio sono oggetti semplici:
    testo:    { testo: 'KICK' }
    elemento: { tag: 'div', attributi: { class: 'step red-step' }, figli: [...] }
  `attributi` e `figli` possono mancare. Il valore di un attributo può essere un numero.
*/

/** Elementi vuoti: non hanno figli né tag di chiusura. */
export const VUOTI = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

/**
 * Esercizio 1. Restituisce l'HTML del nodo, su una riga e senza spazi aggiunti.
 * - Nel testo si sostituiscono & < > con &amp; &lt; &gt;
 * - Nei valori degli attributi si sostituiscono & " con &amp; &quot;
 *   (le parentesi angolari qui si lasciano: per il parser non sono ambigue,
 *   anche se `outerHTML` nei browser recenti le sostituisce)
 * - Gli attributi escono nell'ordine in cui sono scritti nell'oggetto
 * - Un elemento vuoto è solo `<br>`, senza chiusura
 */
export function serializza(nodo) {
  // DA COMPLETARE
  return '';
}

/**
 * Esercizio 2. Specificità di un selettore come terna [id, classi, tag].
 * Va gestito questo sottoinsieme: tag, *, #id, .classe, [attributo], :pseudo-classe
 * semplice (:hover), ::pseudo-elemento, combinatori spazio > + ~.
 * Classi, attributi e pseudo-classi contano nella seconda posizione; tag e
 * pseudo-elementi nella terza; * e i combinatori non contano.
 * Esempio: '#play-stop.playing' -> [1, 1, 0]
 */
export function specificita(selettore) {
  // DA COMPLETARE
  return [0, 0, 0];
}

/**
 * Esercizio 3. Data la lista delle dichiarazioni che si applicano a un elemento
 * per la stessa proprietà, nell'ordine in cui compaiono nel foglio di stile,
 * restituisce quella vincente (lo stesso oggetto), o null se la lista è vuota.
 * Ogni dichiarazione è { selettore, valore, importante } con importante facoltativo.
 * Origine e layer sono gli stessi per tutte: si confrontano, nell'ordine,
 * importanza, specificità, posizione.
 */
export function dichiarazioneVincente(dichiarazioni) {
  // DA COMPLETARE
  return null;
}
