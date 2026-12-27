/*
  Laboratorio 26 - soluzione

  Ogni nodo lettore (derivato o effetto) ha uno stato. La scrittura SPINGE solo un avviso lungo
  il grafo; il valore si TIRA quando qualcuno legge. FORSE significa: è cambiato qualcosa più a
  monte, ma il derivato in mezzo potrebbe dare lo stesso risultato.
*/
const PULITO = 0;
const FORSE = 1;
const SPORCO = 2;

let lettore = null;
let gruppi = 0;
let scaricando = false;
const inCoda = new Set();

function registra(fonte) {
  if (!lettore || lettore.fermo) return;
  lettore.fonti.add(fonte);
  fonte.lettori.add(lettore);
}

function scollega(nodo) {
  for (const fonte of nodo.fonti) fonte.lettori.delete(nodo);
  nodo.fonti.clear();
}

function conLettore(nodo, corpo) {
  const precedente = lettore;
  lettore = nodo;
  try {
    return corpo();
  } finally {
    lettore = precedente;
  }
}

function avvisa(fonte, stato) {
  for (const nodo of fonte.lettori) {
    const prima = nodo.stato;
    if (prima >= stato) continue;
    nodo.stato = stato;
    if (nodo.effetto) inCoda.add(nodo);
    else if (prima === PULITO) avvisa(nodo, FORSE);
  }
}

/* Riesegue il nodo solo se una sua fonte è cambiata davvero. */
function aggiorna(nodo) {
  if (nodo.stato === FORSE) {
    // Nell'ordine di lettura: se cambia la condizione, il ramo abbandonato non va calcolato.
    for (const fonte of nodo.fonti) {
      if (fonte.riesegui) aggiorna(fonte);
      if (nodo.stato === SPORCO) break;
    }
  }
  const daRifare = nodo.stato === SPORCO;
  nodo.stato = PULITO;
  if (!daRifare) return;
  scollega(nodo); // le dipendenze si raccolgono da capo a ogni esecuzione
  nodo.riesegui();
}

function scarica() {
  if (gruppi > 0 || scaricando) return;
  scaricando = true;
  const errori = [];
  let giri = 0;
  // Un effetto può scrivere e accodarne altri: il Set li visita nello stesso percorso.
  for (const nodo of inCoda) {
    inCoda.delete(nodo);
    if (++giri > 10_000) {
      inCoda.clear();
      errori.push(new Error('gli effetti si risvegliano a vicenda senza fine'));
      break;
    }
    try { aggiorna(nodo); } catch (errore) { errori.push(errore); }
  }
  scaricando = false;
  if (errori.length) throw errori[0];
}

export function segnale(iniziale) {
  const fonte = { valore: iniziale, lettori: new Set() };
  return {
    leggi: () => {
      registra(fonte);
      return fonte.valore;
    },
    scrivi: (nuovo) => {
      if (Object.is(nuovo, fonte.valore)) return;
      fonte.valore = nuovo;
      avvisa(fonte, SPORCO);
      scarica();
    },
  };
}

export function effetto(corpo) {
  let pulizia = null;
  const pulisci = () => {
    const daFare = pulizia;
    pulizia = null;
    if (daFare) conLettore(null, daFare);
  };
  const nodo = {
    effetto: true,
    fermo: false,
    stato: SPORCO,
    fonti: new Set(),
    riesegui: () => {
      pulisci();
      if (nodo.fermo) return; // lo ha fermato la sua stessa pulizia
      const esito = conLettore(nodo, corpo);
      pulizia = typeof esito === 'function' ? esito : null;
      if (nodo.fermo) pulisci(); // si è fermato da solo durante il corpo
    },
  };
  aggiorna(nodo);
  return () => {
    nodo.fermo = true;
    inCoda.delete(nodo);
    scollega(nodo);
    pulisci();
  };
}

export function derivato(calcola) {
  const nodo = {
    valore: undefined,
    errore: null, // un errore si ricorda come un valore: chi legge lo riceve finché una fonte cambia
    stato: SPORCO,
    fonti: new Set(),
    lettori: new Set(),
    riesegui: () => {
      let nuovo;
      let errore = null;
      try { nuovo = conLettore(nodo, calcola); } catch (e) { errore = { causa: e }; }
      if (!errore && !nodo.errore && Object.is(nuovo, nodo.valore)) return;
      nodo.valore = nuovo;
      nodo.errore = errore;
      for (const altro of nodo.lettori) altro.stato = SPORCO;
    },
  };
  return {
    leggi: () => {
      aggiorna(nodo);
      registra(nodo);
      if (nodo.errore) throw nodo.errore.causa;
      return nodo.valore;
    },
  };
}

export function raggruppa(corpo) {
  gruppi += 1;
  try {
    return corpo();
  } finally {
    gruppi -= 1;
    scarica();
  }
}
