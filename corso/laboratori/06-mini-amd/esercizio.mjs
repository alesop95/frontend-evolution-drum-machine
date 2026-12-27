/*
 * Laboratorio 06 - Un piccolo AMD
 *
 * Un grafo è un oggetto: { nomeModulo: ['dipendenza', ...], ... }
 */

/*
 * Esercizio 1a - ordineTopologico(grafo, radice)
 *
 * Restituisce i moduli raggiungibili da radice, ciascuno dopo tutte le sue
 * dipendenze e una volta sola. A parità di vincoli segue l'ordine in cui le
 * dipendenze sono elencate (visita in profondità, inserimento in uscita).
 *
 * - Dipendenza assente dal grafo: Error il cui messaggio contiene il nome della
 *   dipendenza e quello di chi la richiede.
 * - Ciclo: Error con proprietà `ciclo`, per esempio ['a', 'b', 'a']: contiene
 *   solo i nodi del ciclo, non il percorso che ci arriva.
 */
export function ordineTopologico(grafo, radice) {
  throw new Error('Esercizio 1a da completare');
}

/*
 * Esercizio 1b - ondate(grafo, radice)
 *
 * Simula un caricatore che scopre le dipendenze di un file solo dopo averlo
 * ricevuto. Restituisce un array di ondate: la prima è [radice], ogni ondata
 * successiva contiene i moduli scoperti nella precedente e mai richiesti prima,
 * nell'ordine di scoperta. Deve terminare anche se il grafo contiene cicli.
 */
export function ondate(grafo, radice) {
  throw new Error('Esercizio 1b da completare');
}

/*
 * Esercizio 2 - creaCaricatore()
 *
 * Restituisce { define, require }:
 *
 *   define(nome, dipendenze, fabbrica)   registra senza eseguire la fabbrica;
 *                                        un nome già registrato: Error
 *   require(nomi, callback)              risolve i nomi e chiama
 *                                        callback(...moduli); restituisce ciò che
 *                                        restituisce callback
 *
 * - Ogni fabbrica viene eseguita al massimo una volta, e solo se serve.
 * - Le definizioni possono arrivare in qualunque ordine.
 * - Un modulo può valere undefined: la cache deve reggere anche quel caso.
 * - Cicli e moduli mancanti producono gli stessi errori dell'esercizio 1a,
 *   prima di eseguire qualsiasi fabbrica.
 */
export function creaCaricatore() {
  throw new Error('Esercizio 2 da completare');
}
