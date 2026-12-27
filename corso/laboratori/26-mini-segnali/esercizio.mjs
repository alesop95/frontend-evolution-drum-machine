/*
  Laboratorio 26 - Un piccolo sistema di segnali.

  Quattro funzioni che condividono un grafo. Chi viene letto deve sapere chi lo sta leggendo:
  il trucco è una variabile di modulo con il lettore in esecuzione.
  Tutto è sincrono: gli effetti partono prima che la scrittura, o il gruppo più esterno, ritorni.
  Un errore frequente è non rimettere a posto il lettore precedente: usa try/finally.
*/

/**
 * Esercizio 1. Un valore osservabile: { leggi, scrivi }.
 * - leggi() restituisce il valore e registra il lettore in esecuzione, se c'è.
 * - scrivi(valore) risveglia solo i lettori registrati. Se il valore è lo stesso (Object.is),
 *   non succede niente.
 */
export function segnale(iniziale) {
  // DA COMPLETARE
  let valore = iniziale;
  return {
    leggi: () => valore,
    scrivi: (nuovo) => { valore = nuovo; },
  };
}

/**
 * Esercizio 2. Esegue subito `corpo` e lo riesegue quando cambia un segnale letto. Restituisce
 * una funzione che lo ferma.
 * - Le dipendenze sono quelle dell'ULTIMA esecuzione: un ramo non più percorso non risveglia.
 * - Se corpo() restituisce una funzione, è la pulizia: gira prima di ogni nuova esecuzione e
 *   alla fermata, una volta sola. Ciò che la pulizia legge non diventa una dipendenza.
 * - Se un effetto lancia durante un risveglio, gli altri partono lo stesso; poi l'errore si propaga.
 */
export function effetto(corpo) {
  // DA COMPLETARE
  corpo();
  return () => {};
}

/**
 * Esercizio 3. Un valore calcolato da altri: { leggi }.
 * - Pigro: `calcola` non gira finché nessuno legge, nemmeno dopo una scrittura.
 * - Memorizzato: senza cambiamenti nelle sue dipendenze, più letture costano un calcolo.
 * - Si legge come un segnale, anche da un altro derivato o da un effetto.
 * - Se il risultato ricalcolato è lo stesso (Object.is), chi lo legge non si riesegue.
 * - Se calcola() lancia, chi legge riceve l'errore; quando una dipendenza cambia si riprova.
 */
export function derivato(calcola) {
  // DA COMPLETARE
  return { leggi: () => calcola() };
}

/**
 * Esercizio 4. Esegue `corpo` e rimanda gli effetti alla fine: più scritture, un risveglio.
 * - Restituisce il risultato di corpo(). I gruppi si annidano: conta il più esterno.
 * - Dentro il gruppo un derivato letto dopo una scrittura è già aggiornato.
 * - Se corpo() lancia, l'errore si propaga, e le scritture successive funzionano ancora.
 *
 * Vale anche senza gruppi: con a -> b, a -> c e un effetto che legge b e c, una scrittura su
 * `a` esegue l'effetto una volta sola, e mai con un valore nuovo accanto a uno vecchio.
 */
export function raggruppa(corpo) {
  // DA COMPLETARE
  return corpo();
}
