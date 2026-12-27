/* Laboratorio 06 - soluzione */

export function ordineTopologico(grafo, radice) {
  const ordine = [];
  const finiti = new Set();
  const percorso = [];

  function visita(nome, richiedente) {
    if (finiti.has(nome)) return;

    const inizio = percorso.indexOf(nome);
    if (inizio !== -1) {
      const ciclo = [...percorso.slice(inizio), nome];
      throw Object.assign(new Error(`ciclo: ${ciclo.join(' -> ')}`), { ciclo });
    }
    if (!Object.hasOwn(grafo, nome)) {
      throw new Error(`modulo ${nome} non trovato, richiesto da ${richiedente ?? 'ingresso'}`);
    }

    percorso.push(nome);
    for (const dipendenza of grafo[nome]) visita(dipendenza, nome);
    percorso.pop();

    finiti.add(nome);
    ordine.push(nome);
  }

  visita(radice);
  return ordine;
}

export function ondate(grafo, radice) {
  const richiesti = new Set([radice]);
  const risultato = [];
  let corrente = [radice];

  while (corrente.length > 0) {
    risultato.push(corrente);
    const prossima = [];
    for (const nome of corrente) {
      for (const dipendenza of grafo[nome] ?? []) {
        if (richiesti.has(dipendenza)) continue;
        richiesti.add(dipendenza);
        prossima.push(dipendenza);
      }
    }
    corrente = prossima;
  }
  return risultato;
}

export function creaCaricatore() {
  const grafo = Object.create(null);
  const fabbriche = new Map();
  const cache = new Map();

  function define(nome, dipendenze, fabbrica) {
    if (fabbriche.has(nome)) throw new Error(`il modulo ${nome} è già definito`);
    grafo[nome] = [...dipendenze];
    fabbriche.set(nome, fabbrica);
  }

  function require(nomi, callback) {
    /* Prima si controlla tutto, poi si esegue: un errore non lascia lavori a metà. */
    const ordini = nomi.map((nome) => ordineTopologico(grafo, nome));
    for (const nome of ordini.flat()) {
      if (cache.has(nome)) continue;
      const argomenti = grafo[nome].map((d) => cache.get(d));
      cache.set(nome, fabbriche.get(nome)(...argomenti));
    }
    return callback(...nomi.map((nome) => cache.get(nome)));
  }

  return { define, require };
}
