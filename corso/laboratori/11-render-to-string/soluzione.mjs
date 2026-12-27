/*
 * Laboratorio 11 - renderToString minimo e stato serializzato in sicurezza.
 * Soluzione.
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
  const entita = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' };
  return String(testo).replace(/[&<>"']/g, (carattere) => entita[carattere]);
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
  let html = '';
  for (const [nome, valore] of Object.entries(props)) {
    if (nome === 'key' || nome === 'children') continue;
    if (!/^[A-Za-z_:][\w:.-]*$/.test(nome)) throw new Error(`Nome di attributo non valido: ${nome}`);
    if (valore === null || valore === undefined || valore === false || typeof valore === 'function') continue;
    html += ` ${NOMI[nome] ?? nome}="${valore === true ? '' : scappa(valore)}"`;
  }
  return html;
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
  if (nodo === null || nodo === undefined || typeof nodo === 'boolean') return '';
  if (typeof nodo === 'string' || typeof nodo === 'number') return scappa(nodo);
  if (Array.isArray(nodo)) return nodo.map(renderToString).join('');
  const { tipo, props, figli } = nodo;
  if (typeof tipo === 'function') return renderToString(tipo({ ...props, children: figli }));
  const apertura = `<${tipo}${attributi(props)}>`;
  return SENZA_CHIUSURA.has(tipo) ? apertura : `${apertura}${renderToString(figli)}</${tipo}>`;
}

/**
 * JSON da inserire dentro un elemento <script>. Il risultato deve restare
 * JSON valido con lo stesso valore, ma senza i caratteri < > & e senza
 * U+2028 e U+2029, scritti come sequenze \uXXXX.
 */
export function serializzaStato(stato) {
  return JSON.stringify(stato).replace(
    /[<>&\u2028\u2029]/g,
    (carattere) => `\\u${carattere.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}

/**
 * Inserisce HTML e stato nel modello, che contiene una volta sola
 * <!--ssr-outlet--> e <!--ssr-state-->. Lo stato diventa
 * <script>window.__SSR_STATE__ = JSON</script>. Lancia un Error che nomina
 * il segnaposto se manca o è ripetuto nel modello. L'HTML inserito può
 * contenere sequenze come $& : vanno copiate alla lettera.
 */
export function componi(modello, html, stato) {
  const inserisci = (testo, segnaposto, contenuto) => {
    const pezzi = testo.split(segnaposto);
    if (pezzi.length !== 2) throw new Error(`Atteso un solo ${segnaposto}, trovati ${pezzi.length - 1}`);
    return pezzi.join(contenuto);
  };
  const script = `<script>window.__SSR_STATE__ = ${serializzaStato(stato)}</script>`;
  return inserisci(inserisci(modello, '<!--ssr-state-->', script), '<!--ssr-outlet-->', html);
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
  const testo = (nodo) => typeof nodo === 'string' || typeof nodo === 'number';
  if (testo(server) && testo(client)) return String(server) === String(client) ? [] : [{ dove, motivo: 'testo' }];
  if (testo(server) || testo(client) || server.tipo !== client.tipo) return [{ dove, motivo: 'tipo' }];
  const trovate = [];
  for (const nome of new Set([...Object.keys(server.props), ...Object.keys(client.props)])) {
    if (attributi({ [nome]: server.props[nome] }) !== attributi({ [nome]: client.props[nome] })) {
      trovate.push({ dove, motivo: 'attributo', nome });
    }
  }
  if (server.figli.length !== client.figli.length) trovate.push({ dove, motivo: 'figli' });
  const comuni = Math.min(server.figli.length, client.figli.length);
  for (let i = 0; i < comuni; i++) trovate.push(...discordanze(server.figli[i], client.figli[i], `${dove}.${i}`));
  return trovate;
}
