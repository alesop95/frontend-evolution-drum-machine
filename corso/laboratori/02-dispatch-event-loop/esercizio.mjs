/*
  Laboratorio 02 - Un dispatch e un event loop in miniatura.

  I nodi sono oggetti { nome, classi, genitore, ascoltatori }.
  `ascoltatori` è una lista di { tipo, funzione, cattura } (cattura facoltativo).
*/

/** Costruisce un nodo e lo collega al genitore. Già pronta. */
export function nodo(nome, { classi = [], genitore = null } = {}) {
  return { nome, classi, genitore, ascoltatori: [] };
}

/**
 * Esercizio 1. Consegna l'evento { tipo } partendo da `bersaglio`.
 * - Il percorso va dal bersaglio alla radice seguendo `genitore`, e si fissa
 *   prima di chiamare il primo ascoltatore.
 * - Fase di cattura: dalla radice al bersaglio, ascoltatori con cattura = true.
 * - Fase di risalita: dal bersaglio alla radice, gli altri ascoltatori.
 * - La funzione riceve un oggetto evento con: tipo, target (sempre il
 *   bersaglio), currentTarget (il nodo di cui si esegue l'ascoltatore),
 *   stopPropagation().
 * - Dopo stopPropagation() si completano gli ascoltatori dello stesso nodo
 *   nella stessa fase, poi ci si ferma.
 */
export function spedisci(bersaglio, tipo) {
  // DA COMPLETARE
}

/**
 * Esercizio 2. Delega: restituisce una funzione da registrare sul contenitore.
 * Quando arriva un evento, risale da event.target fino a event.currentTarget
 * escluso, cerca il primo nodo che ha la classe indicata e, se c'è, chiama
 * azione(nodoTrovato, evento). Se non c'è, non fa niente.
 */
export function delega(classe, azione) {
  // DA COMPLETARE
  return () => {};
}

/**
 * Esercizio 3. Un event loop minimo. Restituisce un oggetto con:
 *   task(f), microtask(f), frame(f)   accodano
 *   giro(conFrame)                    esegue un giro
 * Un giro esegue al più un task, poi svuota la coda dei microtask. Se conFrame
 * è true, esegue le callback di frame registrate fino a quel momento (quelle
 * che si aggiungono durante il frame restano per il frame dopo), svuotando i
 * microtask dopo ognuna. Un microtask accodato da un microtask si esegue nello
 * stesso svuotamento.
 */
export function creaCiclo() {
  // DA COMPLETARE
  return { task() {}, microtask() {}, frame() {}, giro() {} };
}
