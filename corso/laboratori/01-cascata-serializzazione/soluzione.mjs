/* Laboratorio 01 - soluzione */

export const VUOTI = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

const evadiTesto = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const evadiAttributo = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

export function serializza(nodo) {
  if (nodo.testo !== undefined) return evadiTesto(nodo.testo);
  const attributi = Object.entries(nodo.attributi ?? {})
    .map(([nome, valore]) => ` ${nome}="${evadiAttributo(String(valore))}"`)
    .join('');
  const apertura = `<${nodo.tag}${attributi}>`;
  if (VUOTI.has(nodo.tag)) return apertura;
  return `${apertura}${(nodo.figli ?? []).map(serializza).join('')}</${nodo.tag}>`;
}

// Un'alternativa per ogni tipo di selettore semplice. L'ordine conta: `::` va
// provato prima di `:`, altrimenti un pseudo-elemento conterebbe come classe.
const PEZZO = /(#[\w-]+)|(::[\w-]+)|(\.[\w-]+|\[[^\]]*\]|:[\w-]+)|([a-zA-Z][\w-]*)/g;

export function specificita(selettore) {
  const terna = [0, 0, 0];
  for (const [, id, pseudoElemento, classe, tag] of selettore.matchAll(PEZZO)) {
    if (id) terna[0] += 1;
    else if (classe) terna[1] += 1;
    else if (pseudoElemento || tag) terna[2] += 1;
  }
  return terna;
}

function confronta(a, b) {
  const importanza = Number(Boolean(a.importante)) - Number(Boolean(b.importante));
  if (importanza !== 0) return importanza;
  const sa = specificita(a.selettore);
  const sb = specificita(b.selettore);
  // Confronto lessicografico: una posizione decide solo se le precedenti sono pari.
  for (let i = 0; i < 3; i++) {
    if (sa[i] !== sb[i]) return sa[i] - sb[i];
  }
  return 0;
}

export function dichiarazioneVincente(dichiarazioni) {
  let vincente = null;
  for (const d of dichiarazioni) {
    // A parità vince l'ultima, quindi si sostituisce anche quando il confronto dà 0.
    if (vincente === null || confronta(d, vincente) >= 0) vincente = d;
  }
  return vincente;
}
