/*
 * Laboratorio 13 - Uscita a blocchi fuori ordine, con segnaposto.
 * Soluzione.
 *
 * Una pagina è una stringa oppure un elenco di parti. Ogni parte è una
 * stringa o un confine creato con sospeso(): un segnaposto da mostrare
 * subito e una promessa che darà il contenuto, a sua volta una pagina.
 *
 * Protocollo dei blocchi (oggetti, per restare leggibili):
 *   { tipo: 'guscio',    html }       il primo, sempre uno
 *   { tipo: 'contenuto', id, html }   un confine risolto
 *   { tipo: 'errore',    id }         un confine fallito
 *
 * Nell'HTML un confine in attesa si scrive così:
 *   <!--$0-->SEGNAPOSTO<!--/$0-->
 * con id numerati da 0 nell'ordine in cui vengono scritti.
 */

export function sospeso(segnaposto, promessa) {
  return { segnaposto, promessa };
}

/* ---- Esercizio A: il flusso --------------------------------------------- */

/**
 * Generatore asincrono dei blocchi. Il guscio esce senza aspettare
 * nessuna promessa; i confini escono nell'ordine in cui si risolvono, non
 * in quello in cui compaiono. Un contenuto può contenere altri confini:
 * prendono id nuovi ed escono dopo di lui. Il generatore termina quando
 * nessun confine è più in attesa. Un confine fallito non ferma gli altri.
 */
export async function* trasmetti(pagina) {
  const arrivati = []; // la coda conserva l'ordine di arrivo anche se chi legge è lento
  let mancanti = 0;
  let prossimoId = 0;
  let sveglia = () => {};
  const consegna = (esito) => {
    arrivati.push(esito);
    sveglia();
  };

  const scrivi = (parti) =>
    [parti].flat().map((parte) => {
      if (typeof parte === 'string') return parte;
      const id = prossimoId++;
      mancanti += 1;
      Promise.resolve(parte.promessa).then(
        (contenuto) => consegna({ id, contenuto }),
        () => consegna({ id, fallito: true }),
      );
      return `<!--$${id}-->${parte.segnaposto}<!--/$${id}-->`;
    }).join('');

  yield { tipo: 'guscio', html: scrivi(pagina) };
  while (mancanti > 0) {
    if (arrivati.length === 0) await new Promise((r) => { sveglia = r; });
    const esito = arrivati.shift();
    mancanti -= 1;
    yield esito.fallito
      ? { tipo: 'errore', id: esito.id }
      : { tipo: 'contenuto', id: esito.id, html: scrivi(esito.contenuto) };
  }
}

/**
 * Il lato del browser: applica un blocco al documento corrente e
 * restituisce il nuovo documento.
 *  - guscio: diventa il documento;
 *  - contenuto: sostituisce il segnaposto e i suoi due marcatori;
 *  - errore: il segnaposto resta, spariscono i marcatori.
 * Se i marcatori dell'id non ci sono, lancia un Error che contiene l'id.
 */
export function applica(documento, blocco) {
  if (blocco.tipo === 'guscio') return blocco.html;
  const apertura = `<!--$${blocco.id}-->`;
  const chiusura = `<!--/$${blocco.id}-->`;
  const inizio = documento.indexOf(apertura);
  const fine = documento.indexOf(chiusura);
  if (inizio === -1 || fine === -1) throw new Error(`Confine ${blocco.id} assente dal documento`);
  const segnaposto = documento.slice(inizio + apertura.length, fine);
  return documento.slice(0, inizio)
    + (blocco.tipo === 'errore' ? segnaposto : blocco.html)
    + documento.slice(fine + chiusura.length);
}

/* ---- Esercizio B: che cosa può attraversare il confine -------------------- */

/**
 * Restituisce i percorsi dei valori che un componente server non può passare
 * come props a un componente client (modello ridotto delle regole di React):
 *  - ammessi: null, undefined, stringhe, numeri, booleani, bigint, Date,
 *    promesse (senza guardarci dentro), simboli creati con Symbol.for;
 *  - array, Map, Set e oggetti semplici: ammessi se lo è ciò che contengono;
 *  - non ammessi: funzioni, altri simboli, istanze di altre classi, oggetti
 *    con prototipo null.
 *
 * Percorsi: 'props.onSelect', 'props.presets[1].carica'; per Map e Set
 * l'indice conta gli elementi ('props.mappa[0]') e per una voce di Map si
 * controllano chiave e valore, segnalando la voce una volta sola.
 * I cicli non vanno seguiti all'infinito, ma un oggetto condiviso fra due
 * props va segnalato in entrambi i percorsi: `visti` contiene i soli antenati.
 */
export function nonSerializzabili(props, dove = 'props', visti = new Set()) {
  if (props === null || ['undefined', 'string', 'number', 'boolean', 'bigint'].includes(typeof props)) return [];
  if (typeof props === 'symbol') return Symbol.keyFor(props) === undefined ? [dove] : [];
  if (typeof props === 'function') return [dove];
  if (props instanceof Date || props instanceof Promise || visti.has(props)) return [];
  visti = new Set(visti).add(props);
  if (Array.isArray(props) || props instanceof Set) {
    return [...props].flatMap((valore, i) => nonSerializzabili(valore, `${dove}[${i}]`, visti));
  }
  if (props instanceof Map) {
    return [...props].flatMap(([chiave, valore], i) => {
      const guasti = [...nonSerializzabili(chiave, '', visti), ...nonSerializzabili(valore, '', visti)];
      return guasti.length > 0 ? [`${dove}[${i}]`] : [];
    });
  }
  if (Object.getPrototypeOf(props) !== Object.prototype) return [dove];
  return Object.entries(props).flatMap(([nome, valore]) => nonSerializzabili(valore, `${dove}.${nome}`, visti));
}
