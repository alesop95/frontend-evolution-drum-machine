/*
 * Laboratorio 23 - Un piccolo jQuery
 *
 * Gira su un DOM finto, definito in prova.test.mjs. Un elemento finto offre:
 *   querySelectorAll(selettore), matches(selettore), parentNode,
 *   classList (add, remove, contains), textContent, addEventListener(tipo, f).
 * L'evento offre target, type, stopPropagation() e, come nei browser veri,
 * cancelBubble, che vale true dopo stopPropagation().
 * I selettori sono semplici: 'div', '.step', '.step.acceso'.
 */

/*
 * Esercizio 1 - creaDollaro(documento)
 *
 * Restituisce la funzione $. $(x) produce sempre una collezione: un oggetto con
 * length e gli elementi agli indici 0, 1, 2... x può essere un selettore (cercato
 * in documento), un elemento, un array di elementi, un'altra collezione, oppure
 * null o undefined, che danno una collezione vuota.
 *
 * I metodi stanno in $.fn, che è il prototipo di tutte le collezioni: aggiungere
 * una funzione a $.fn la rende disponibile anche a quelle già create.
 *
 *   each(f)            chiama f(indice, elemento) con this = elemento; se f
 *                      restituisce false si ferma
 *   find(selettore)    nuova collezione dei discendenti, senza ripetizioni; quella
 *                      di partenza non cambia
 *   addClass(nome), removeClass(nome)
 *   toggleClass(nome)  ogni elemento inverte la propria classe
 *   toggleClass(nome, stato)   aggiunge o toglie secondo stato
 *   hasClass(nome)     true se almeno un elemento ha la classe
 *   text()             testo del primo elemento, undefined se non ce ne sono
 *   text(valore)       lo scrive in tutti
 *   data(chiave)       valore conservato per il primo elemento
 *   data(chiave, valore)       lo conserva per ogni elemento
 *
 * Chi scrive agisce su tutti gli elementi e restituisce la collezione; chi legge
 * restituisce un valore. I dati appartengono all'elemento, non alla collezione:
 * $(el).data('n', 1) si rilegge da un altro $(el).
 */
export function creaDollaro(documento) {
  throw new Error('Esercizio 1 da completare');
}

/*
 * Esercizio 2 - aggiungiEventi($)
 *
 * Aggiunge a $.fn i metodi on e off. Di $ usa soltanto $.fn e this.each.
 *
 *   on(tipo, f)               gestore diretto
 *   on(tipo, selettore, f)    gestore delegato
 *   off(tipo)                 toglie i gestori
 *
 * tipo può avere uno spazio dei nomi: 'click.gioco'. off accetta 'click',
 * 'click.gioco' e '.gioco' (qualunque evento di quello spazio). Entrambi i metodi
 * restituiscono la collezione.
 *
 * Quando l'evento arriva all'elemento E su cui si è chiamato on:
 * - si risale da evento.target fino a E escluso; per ogni nodo si eseguono i
 *   gestori delegati il cui selettore gli corrisponde, con this = quel nodo;
 * - poi si eseguono i gestori diretti di E, con this = E;
 * - l'ordine è quindi dal nodo più interno al più esterno, qualunque sia l'ordine
 *   di registrazione; sullo stesso nodo vale l'ordine di registrazione;
 * - se un gestore chiama evento.stopPropagation(), gli altri gestori dello stesso
 *   nodo vengono ancora eseguiti, quelli dei nodi più esterni no, E compreso;
 * - togliere un gestore durante l'evento ha effetto dall'evento successivo.
 *
 * Suggerimento: per ogni elemento e tipo basta un solo addEventListener, che
 * consulta un elenco di gestori.
 */
export function aggiungiEventi($) {
  throw new Error('Esercizio 2 da completare');
}
