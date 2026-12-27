/*
 * Laboratorio 24 - Un modello osservabile
 *
 * Completa i corpi. Le firme e le esportazioni non cambiano; puoi aggiungere
 * campi privati e metodi di servizio.
 */

/*
 * Esercizio 1 - Eventi
 *
 *   on(nome, fn, contesto)     registra fn; verrà chiamata con this = contesto
 *                              (se manca, this = l'oggetto che emette)
 *   off(nome, fn, contesto)    toglie le registrazioni che corrispondono a tutti
 *                              gli argomenti dati; un argomento undefined vale "qualsiasi"
 *   emetti(nome, ...argomenti) chiama, nell'ordine di registrazione, chi ascolta nome
 *
 * - on, off ed emetti restituiscono this.
 * - Chi si toglie durante un avviso non fa perdere il turno agli altri; chi si
 *   aggiunge durante un avviso aspetta il successivo.
 * - Qualunque stringa è un nome valido, anche 'toString' o 'constructor'.
 */

/*
 * Esercizio 2 - listenTo e stopListening, sulla stessa classe
 *
 *   listenTo(altro, nome, fn)       ascolta un altro oggetto Eventi, con this = chi ascolta
 *   stopListening(altro, nome, fn)  chiude gli ascolti che corrispondono; senza argomenti, tutti
 *
 * - Restituiscono this.
 * - Si chiudono solo gli ascolti di questo oggetto: un altro che usa la stessa fn resta.
 * - Dopo stopListening() chi ascoltava deve poter essere raccolto dal garbage
 *   collector anche se l'oggetto ascoltato vive ancora. Chiudere solo una parte
 *   degli ascolti non deve impedire di chiudere gli altri più tardi.
 */
export class Eventi {
  on(nome, fn, contesto) {
    throw new Error('Esercizio 1 da completare');
  }

  off(nome, fn, contesto) {
    throw new Error('Esercizio 1 da completare');
  }

  emetti(nome, ...argomenti) {
    throw new Error('Esercizio 1 da completare');
  }

  listenTo(altro, nome, fn) {
    throw new Error('Esercizio 2 da completare');
  }

  stopListening(altro, nome, fn) {
    throw new Error('Esercizio 2 da completare');
  }
}

/*
 * Esercizio 3 - Modello
 *
 *   new Modello(attributi)   copia gli attributi iniziali, senza emettere nulla
 *   get(nome)                undefined se l'attributo non esiste
 *   set(nome, valore)        oppure set({ nome: valore, ... }); restituisce this
 *
 * set confronta con Object.is e:
 * 1. applica tutti i valori prima di emettere qualunque evento;
 * 2. per ogni attributo cambiato emette 'change:nome' con argomenti (modello, valore);
 * 3. poi emette un solo 'change' con argomento (modello), se almeno un attributo è cambiato.
 *
 * Un ascoltatore può chiamare set a sua volta. Il set interno emette subito i propri
 * 'change:nome', mentre 'change' spetta al set più esterno e arriva quando lo stato è
 * assestato. Se a cambiare qualcosa è un ascoltatore di 'change', segue un altro 'change'.
 *
 * Se un ascoltatore lancia un'eccezione, questa arriva a chi ha chiamato set e i set
 * successivi funzionano normalmente.
 */
export class Modello extends Eventi {
  constructor(attributi = {}) {
    super();
  }

  get(nome) {
    throw new Error('Esercizio 3 da completare');
  }

  set(nome, valore) {
    throw new Error('Esercizio 3 da completare');
  }
}
