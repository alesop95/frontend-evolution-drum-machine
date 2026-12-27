/*
 * Laboratorio 07 - Un piccolo bundler e un sequencer provabile senza browser
 */

/*
 * Fornita: percorsi letterali passati a require() in un sorgente CommonJS.
 * Commenti e stringhe vengono riconosciuti per primi, così un require scritto
 * dentro un commento non conta. Resta un'approssimazione: non riconosce i
 * letterali di espressione regolare, né i require dentro un template literal.
 * Un bundler vero costruisce l'albero sintattico.
 */
export function trovaRequire(sorgente) {
  const pezzi = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|\brequire\(\s*(['"])([^'"\n]+)\1\s*\)|(['"`])(?:\\[\s\S]|(?!\3)[^\\])*\3/g;
  return [...sorgente.matchAll(pezzi)].map((m) => m[2]).filter(Boolean);
}

/*
 * Esercizio 1a - risolvi(richiedente, richiesta)
 *
 * risolvi('src/index.js', './modules/ui')          -> 'src/modules/ui.js'
 * risolvi('src/modules/ui.js', '../index.js')      -> 'src/index.js'
 *
 * Gestisce solo percorsi che cominciano con './' o '../' (altrimenti Error) e
 * aggiunge '.js' se manca. I separatori sono sempre '/'.
 */
export function risolvi(richiedente, richiesta) {
  throw new Error('Esercizio 1a da completare');
}

/*
 * Esercizio 1b - impacchetta(file, ingresso)
 *
 * `file` è un oggetto { percorso: sorgente CommonJS }. Restituisce una stringa
 * JavaScript che è una sola espressione: valutata, esegue l'ingresso e vale il
 * suo module.exports.
 *
 * - Il bundle contiene solo i moduli raggiungibili dall'ingresso.
 * - Ogni sorgente sta in una funzione (module, exports, require).
 * - Un modulo viene eseguito una volta, al primo require, e resta in cache.
 * - La cache viene riempita prima di eseguire il modulo: nei cicli chi arriva
 *   secondo vede le esportazioni già presenti.
 * - Un file mancante è un errore di impacchettamento, con il nome del file
 *   cercato e quello di chi lo richiede.
 * - Un sorgente che termina con un commento // non deve rompere il bundle.
 */
export function impacchetta(file, ingresso) {
  throw new Error('Esercizio 1b da completare');
}

/*
 * Esercizio 2 - creaSequencer({ modello, audio, pianifica, annulla })
 *
 * Restituisce { avvia, ferma, cambiaBpm }. Nessun riferimento a document,
 * AudioContext, setInterval: tutto arriva dai parametri.
 *
 *   modello    lo stesso contratto della tappa 3: advanceClock, getActiveIndex,
 *              isMuted, isStepActive, getSoundType, isPlaying, setPlaying,
 *              resetClock, getBpm, setBpm
 *   audio      { trigger(tipo) }
 *   pianifica  (fn, ms) -> id, ripete fn ogni ms, come setInterval
 *   annulla    (id) -> ferma la ripetizione, come clearInterval
 *
 * - Un passo dura Math.round(60000 / bpm) ms, come nella tappa 3.
 * - A ogni passo: avanza, poi suona se non è muto e il passo è acceso.
 * - avvia() durante la riproduzione non crea un secondo timer.
 * - ferma() da fermo non fa nulla; altrimenti annulla il timer e riporta
 *   indietro l'orologio con resetClock().
 * - cambiaBpm(v) aggiorna il modello e, solo se si sta suonando, riavvia il
 *   timer con il nuovo intervallo senza spostare il passo corrente.
 */
export function creaSequencer({ modello, audio, pianifica, annulla }) {
  throw new Error('Esercizio 2 da completare');
}
