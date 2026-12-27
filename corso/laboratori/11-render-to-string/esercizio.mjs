/*
 * Laboratorio 11 - renderToString minimo e stato serializzato in sicurezza.
 * Esercizio: completa i corpi segnati con TODO.
 */

const SENZA_CHIUSURA = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const NOMI = { className: 'class', htmlFor: 'for' };

/** Crea un elemento: { tipo, props, figli }. */
export function h(tipo, props, ...figli) {
  return { tipo, props: props ?? {}, figli: figli.flat(Infinity) };
}

/* ---- Esercizio A: dal componente alla pagina ---------------------------- */

/** Sostituisce & < > " ' con &amp; &lt; &gt; &quot; &#x27; */
export function scappa(testo) {
  // TODO: attenzione all'ordine, o fai una sola passata
}

/**
 * Attributi in HTML, ciascuno preceduto da uno spazio.
 *  - null, undefined, false e le funzioni si omettono;
 *  - true produce il nome con valore vuoto:  disabled="";
 *  - className diventa class, htmlFor diventa for (vedi NOMI);
 *  - `key` e `children` si omettono;
 *  - un nome che non corrisponde a /^[A-Za-z_:][\w:.-]*$/ lancia un Error
 *    'Nome di attributo non valido'.
 */
export function attributi(props) {
  // TODO
}

/**
 * Rende un albero in una stringa.
 *  - null, undefined, true e false: stringa vuota;
 *  - stringhe e numeri: testo con escaping;
 *  - array: concatenazione;
 *  - tipo funzione: componente, chiamato con { ...props, children: figli };
 *  - elementi in SENZA_CHIUSURA: niente figli né tag finale.
 */
export function renderToString(nodo) {
  // TODO
}

/**
 * JSON da inserire dentro un elemento <script>. Il risultato deve restare
 * JSON valido con lo stesso valore, ma senza i caratteri < > & e senza
 * U+2028 e U+2029, scritti come sequenze \uXXXX.
 */
export function serializzaStato(stato) {
  // TODO: parti da JSON.stringify
}

/**
 * Inserisce HTML e stato nel modello, che contiene una volta sola
 * <!--ssr-outlet--> e <!--ssr-state-->. Lo stato diventa
 * <script>window.__SSR_STATE__ = JSON</script>. Lancia un Error che nomina
 * il segnaposto se manca o è ripetuto nel modello. L'HTML inserito può
 * contenere sequenze come $& : vanno copiate alla lettera.
 */
export function componi(modello, html, stato) {
  // TODO: String.replace interpreta i $ nella stringa di sostituzione
}

/* ---- Esercizio B: trovare le discordanze -------------------------------- */

/**
 * Confronta l'albero reso dal server con quello del primo render nel
 * browser (soli elementi e testo, nessun componente) e restituisce l'elenco
 * delle differenze, nell'ordine di visita:
 *   { dove, motivo: 'testo' | 'tipo' | 'attributo' | 'figli', nome? }
 *
 *  - due testi diversi, confrontati come stringhe: 'testo';
 *  - testo contro elemento, o tipi diversi: 'tipo', senza scendere;
 *  - attributi() diverso per una singola proprietà: 'attributo' con `nome`
 *    (le funzioni non contano: i gestori non stanno nell'HTML);
 *  - numero di figli diverso: 'figli', poi si confrontano quelli in comune.
 *
 * `dove` è un percorso di indici: 'radice', 'radice.0', 'radice.0.2'.
 */
export function discordanze(server, client, dove = 'radice') {
  // TODO
}
