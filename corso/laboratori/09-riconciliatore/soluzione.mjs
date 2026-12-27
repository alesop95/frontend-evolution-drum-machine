/*
 * Laboratorio 09 - Mini riconciliatore con chiavi.
 * Soluzione.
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
  const modifiche = {};
  for (const nome of new Set([...Object.keys(prima), ...Object.keys(dopo)])) {
    if (!Object.is(prima[nome], dopo[nome])) modifiche[nome] = dopo[nome];
  }
  return modifiche;
}

/** Identità di un figlio fra i fratelli: la chiave, altrimenti la posizione. */
export function identita(figlio, indice) {
  return figlio.chiave !== null ? `k:${figlio.chiave}` : `i:${indice}`;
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
  if (prima.tipo !== dopo.tipo) return [{ op: 'sostituisci', dove }];
  const operazioni = [];
  const modifiche = confrontaProps(prima.props, dopo.props);
  if (Object.keys(modifiche).length > 0) operazioni.push({ op: 'aggiorna', dove, modifiche });
  return operazioni.concat(riconciliaFigli(prima.figli, dopo.figli, dove));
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
  const vecchi = new Map(prima.map((figlio, indice) => [identita(figlio, indice), { figlio, indice }]));
  const nuovi = new Map();
  dopo.forEach((figlio, indice) => {
    const id = identita(figlio, indice);
    if (nuovi.has(id)) throw new Error(`Identità ripetuta fra fratelli: ${id}`);
    nuovi.set(id, figlio);
  });

  const operazioni = [];
  for (const [id, { figlio }] of vecchi) {
    if (nuovi.get(id)?.tipo !== figlio.tipo) operazioni.push({ op: 'rimuovi', dove: `${dove}/${id}` });
  }

  let piuAlta = -1;
  dopo.forEach((figlio, indice) => {
    const id = identita(figlio, indice);
    const qui = `${dove}/${id}`;
    const vecchio = vecchi.get(id);
    if (vecchio?.figlio.tipo !== figlio.tipo) {
      operazioni.push({ op: 'crea', dove: qui, indice });
      return;
    }
    if (vecchio.indice < piuAlta) operazioni.push({ op: 'sposta', dove: qui, indice });
    else piuAlta = vecchio.indice;
    operazioni.push(...riconcilia(vecchio.figlio, figlio, qui));
  });
  return operazioni;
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
  if (!memo) return dopo.length;
  const vecchi = new Map(prima.map((figlio, indice) => [identita(figlio, indice), figlio]));
  return dopo.filter((figlio, indice) => {
    const vecchio = vecchi.get(identita(figlio, indice));
    return !vecchio || Object.keys(confrontaProps(vecchio.props, figlio.props)).length > 0;
  }).length;
}
