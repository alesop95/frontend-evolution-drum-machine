/*
  Laboratorio 20 - Un validatore componibile e la fuga dei caratteri per contesto.

  Uno schema è una funzione che riceve un dato sconosciuto e restituisce un esito:
    { ok: true, valore }
    { ok: false, problemi: [{ percorso: ['tracce', 2, 'volume'], messaggio: 'al massimo 1' }] }

  Uno schema non lancia mai per colpa del dato: un ingresso sbagliato è un caso previsto.
  Il percorso è un elenco di chiavi (testi) e di posizioni (numeri), dall'esterno verso l'interno.
  Uno schema semplice non sa dove si trova: usa il percorso vuoto, e chi lo contiene lo completa.
*/

/**
 * Esercizio 1. Schemi semplici. Messaggi attesi, nell'ordine in cui si controllano:
 *   testo:  'atteso un testo', 'almeno N caratteri', 'al massimo N caratteri'
 *   numero: 'atteso un numero' (anche per NaN e Infinity), 'atteso un numero intero',
 *           'almeno N', 'al massimo N'
 * Nessuna conversione: '120' non è un numero.
 */
export const testo = ({ min = 0, max = Infinity } = {}) => (dato) => {
  // DA COMPLETARE
  return { ok: true, valore: dato };
};

export const numero = ({ min = -Infinity, max = Infinity, intero = false } = {}) => (dato) => {
  // DA COMPLETARE
  return { ok: true, valore: dato };
};

/**
 * Esercizio 2. Schemi che contengono altri schemi. Raccolgono tutti i problemi, non solo il primo.
 *   elenco:  'atteso un elenco'; 'al massimo N elementi', nel qual caso gli elementi non si esaminano
 *   oggetto: 'atteso un oggetto' (null e gli elenchi non lo sono); 'campo mancante';
 *            'campo non previsto' per ogni chiave propria che la forma non dichiara
 * Prima i problemi dei campi, nell'ordine della forma, poi i campi non previsti.
 * Il valore restituito è nuovo e contiene solo i campi dichiarati.
 * Un campo ereditato dal prototipo non conta come presente.
 */
export const elenco = (schema, { max = Infinity } = {}) => (dato) => {
  // DA COMPLETARE
  return { ok: true, valore: dato };
};

export const oggetto = (forma) => (dato) => {
  // DA COMPLETARE
  return { ok: true, valore: dato };
};

/** Esercizio 3. ['tracce', 2, 'volume'] diventa 'tracce[2].volume'. Il percorso vuoto diventa ''. */
export function scriviPercorso(percorso) {
  // DA COMPLETARE
  return percorso.join('.');
}

/**
 * Esercizio 4. Lo stesso testo richiede una fuga diversa secondo il punto in cui finisce.
 *
 * perHtml: per il contenuto di un elemento o per un attributo fra virgolette.
 *   Sostituisce & < > " ' con &amp; &lt; &gt; &quot; &#39;.
 *
 * perCollegamento: per il valore di href. Restituisce l'indirizzo ricevuto se il protocollo è
 *   http, https o mailto, oppure se è relativo; altrimenti null. Il protocollo lo decide il
 *   parser degli URL, non un confronto sul testo: il browser ignora spazi e a capo.
 *
 * perScript: per un dato scritto dentro un elemento <script>. È JSON in cui < > & U+2028 e U+2029
 *   sono scritti come \u003c, \u003e, \u0026, \u2028, \u2029. JSON.parse deve ridare il dato.
 */
export function perHtml(valore) {
  // DA COMPLETARE
  return String(valore);
}

export function perCollegamento(indirizzo) {
  // DA COMPLETARE
  return indirizzo;
}

export function perScript(dato) {
  // DA COMPLETARE
  return JSON.stringify(dato);
}
