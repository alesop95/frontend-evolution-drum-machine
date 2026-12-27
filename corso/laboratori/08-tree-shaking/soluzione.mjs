/* Laboratorio 08 - soluzione */

export function analizza(grafo, ingresso) {
  const inclusi = new Set();
  const vive = new Map();
  const daUsare = [];

  function modulo(file) {
    if (!Object.hasOwn(grafo, file)) throw new Error(`file inesistente: ${file}`);
    return grafo[file];
  }

  function includi(file) {
    const { importa = [], corpo = [] } = modulo(file);
    if (inclusi.has(file)) return;
    inclusi.add(file);
    vive.set(file, new Set());
    daUsare.push(...corpo);
    for (const altro of importa) {
      if (modulo(altro).effetti !== false) includi(altro);
    }
  }

  includi(ingresso);

  while (daUsare.length > 0) {
    const [file, nome] = daUsare.pop();
    const { esporta = {} } = modulo(file);
    includi(file);
    const nomi = nome === '*' ? Object.keys(esporta) : [nome];
    for (const n of nomi) {
      if (!Object.hasOwn(esporta, n)) throw new Error(`${file} non esporta ${n}`);
      if (vive.get(file).has(n)) continue;
      vive.get(file).add(n);
      daUsare.push(...esporta[n]);
    }
  }

  const ordinati = [...inclusi].sort();
  return {
    inclusi: ordinati,
    vive: Object.fromEntries(ordinati.map((f) => [f, [...vive.get(f)].sort()])),
    rimosse: Object.fromEntries(ordinati.map((f) =>
      [f, Object.keys(grafo[f].esporta ?? {}).filter((n) => !vive.get(f).has(n)).sort()]))
  };
}

export function creaRegistro(moduli) {
  const cache = new Map();

  return function importa(nome) {
    if (cache.has(nome)) return cache.get(nome);
    if (!Object.hasOwn(moduli, nome)) throw new Error(`modulo sconosciuto: ${nome}`);

    const namespace = Object.create(null);
    cache.set(nome, namespace);

    const esporta = (lettori) => {
      for (const [chiave, get] of Object.entries(lettori)) {
        /* Senza set, assegnare in modo strict lancia TypeError. */
        Object.defineProperty(namespace, chiave, { get, enumerable: true });
      }
    };
    moduli[nome](esporta, importa);
    return namespace;
  };
}
