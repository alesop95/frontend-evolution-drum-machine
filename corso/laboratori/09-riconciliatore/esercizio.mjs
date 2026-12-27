/*
 * Laboratorio 09 - Mini riconciliatore con chiavi.
 * Esercizio: completa i corpi segnati con TODO.
 *
 * Un elemento è un oggetto semplice: { tipo, chiave, props, figli }.
 * Nessun DOM: riconcilia() restituisce l'elenco delle operazioni che
 * un renderer dovrebbe eseguire.
 */

/** Crea un elemento. `key` non finisce in props: serve solo al genitore. */
export function el(tipo, props = {}, ...figli) {
  const { key = null, ...resto } = props;
  return { tipo, chiave: key === null ? null : String(key), props: resto, figli };
}

/* ---- Esercizio A: il confronto ---------------------------------------- */

/**
 * Restituisce le sole proprietà cambiate, come { nome: nuovoValore }.
 * Una proprietà sparita vale undefined. Confronto con Object.is.
 */
export function confrontaProps(prima, dopo) {
  // TODO: confronta l'unione dei nomi di `prima` e `dopo`
}

/** Identità di un figlio fra i fratelli: la chiave, altrimenti la posizione. */
export function identita(figlio, indice) {
  // TODO: 'k:<chiave>' se la chiave c'è, 'i:<indice>' altrimenti
}

/**
 * Confronta due elementi che occupano lo stesso posto.
 *
 *  - tipo diverso: { op: 'sostituisci', dove } e non si scende nei figli;
 *  - props diverse: { op: 'aggiorna', dove, modifiche };
 *  - poi i figli, con riconciliaFigli.
 *
 * `dove` è il percorso di identità, per esempio 'radice/k:kick/i:0'.
 */
export function riconcilia(prima, dopo, dove = 'radice') {
  // TODO
}

/**
 * Confronta due elenchi di fratelli.
 *
 *  1. Prima le rimozioni: ogni vecchio figlio senza un nuovo figlio con la
 *     stessa identità e lo stesso tipo produce { op: 'rimuovi', dove }.
 *  2. Poi si scorrono i nuovi da sinistra a destra:
 *      - senza corrispondente: { op: 'crea', dove, indice };
 *      - con corrispondente: se la sua vecchia posizione è minore della
 *        più alta già incontrata, { op: 'sposta', dove, indice };
 *        altrimenti quella posizione diventa la più alta. In entrambi i
 *        casi si prosegue dentro il figlio con riconcilia().
 *  3. Due nuovi fratelli con la stessa identità: lancia un Error il cui
 *     messaggio contiene la parola "ripetuta".
 */
export function riconciliaFigli(prima, dopo, dove = 'radice') {
  // TODO
}

/* ---- Esercizio B: il lavoro prima del confronto ------------------------ */

/**
 * Quanti figli-componente vengono eseguiti quando il genitore passa da
 * `prima` a `dopo` (due elenchi di elementi con le stesse identità)?
 *  - senza memo: tutti, qualunque cosa contengano le props;
 *  - con memo: solo quelli le cui props differiscono (Object.is, un
 *    livello), più quelli che prima non c'erano.
 */
export function contaRender(prima, dopo, { memo = false } = {}) {
  // TODO
}
