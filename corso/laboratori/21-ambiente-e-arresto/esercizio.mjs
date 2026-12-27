/*
  Laboratorio 21 - Leggere l'ambiente e spegnersi in ordine.

  Le variabili d'ambiente sono testi scritti fuori dal programma: si controllano una volta,
  all'avvio, e il resto del codice riceve un oggetto già tipizzato e non modificabile.

  Uno schema associa a ogni nome una regola:
    { tipo: 'testo' }
    { tipo: 'intero', min, max }
    { tipo: 'scelta', valori: ['prova', 'produzione'] }
  più, facoltativi, `predefinito` (già nel tipo finale) e `segreto: true`.
*/

/**
 * Esercizio 1. Restituisce la configurazione congelata, con le sole variabili dello schema.
 * - Una variabile assente o fatta di soli spazi usa `predefinito`, oppure è un problema.
 * - Un intero è scritto in cifre, con un eventuale segno meno: '80a', '1e3' e '3.5' non lo sono.
 * - Se ci sono problemi lancia un solo Error che li elenca tutti, nell'ordine dello schema:
 *
 *     Ambiente non valido
 *     PORTA: atteso un numero intero, ricevuto "80a"
 *     PORTA: atteso un valore fra 1 e 65535, ricevuto "0"
 *     MODO: valori ammessi: prova, produzione, ricevuto "x"
 *     CHIAVE: manca
 *
 * - Per una variabile segreta, al posto del valore fra virgolette compare [nascosto].
 */
export function leggiAmbiente(schema, ambiente) {
  // DA COMPLETARE
  return { ...ambiente };
}

/**
 * Esercizio 2. Sostituisce ogni occorrenza di ogni segreto con [nascosto].
 * I segreti possono contenere caratteri speciali delle espressioni regolari, contenersi
 * a vicenda o essere vuoti (e allora si ignorano). L'elenco ricevuto non si modifica.
 */
export function maschera(messaggio, segreti) {
  // DA COMPLETARE
  return messaggio;
}

/**
 * Esercizio 3. Arresto ordinato. Restituisce { pronto, arresta }.
 *
 *   chiudiServer  funzione: smette di accettare e risolve quando le richieste in corso finiscono
 *   risorse       [{ nome, chiudi }] nell'ordine in cui sono state aperte
 *   orologio      { imposta(funzione, ms) -> id, annulla(id) }, sostituibile nelle prove
 *   limite        millisecondi concessi all'intera sequenza
 *   esci          riceve il codice di uscita; si chiama una volta sola
 *   registra      riceve una riga di testo
 *
 * - pronto() vale true fino alla prima chiamata di arresta(), poi subito false.
 * - arresta() chiude il server, poi le risorse in ordine inverso, una alla volta.
 *   Dopo ogni chiusura registra 'chiuso NOME'; il server si chiama 'server'.
 * - Una chiusura che fallisce registra 'errore NOME', non ferma le altre e porta il codice a 1.
 * - Alla fine annulla il timer ed esce, con 0 se tutto è riuscito.
 * - Allo scadere del limite registra 'tempo scaduto' ed esce con 1. Da lì in poi non comincia
 *   altre chiusure e non esce una seconda volta.
 * - Chiamate ripetute (due segnali) restituiscono la stessa promessa.
 */
export function creaArresto({ chiudiServer, risorse, orologio, limite, esci, registra }) {
  // DA COMPLETARE
  return {
    pronto: () => true,
    arresta: async () => esci(0),
  };
}
