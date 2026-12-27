/* Laboratorio 05 - soluzione */

export function creaModello({ canali = 4, passi = 16, bpm = 120 } = {}) {
  const copia = (griglia) => griglia.map((riga) => [...riga]);

  let griglia = Array.from({ length: canali }, () => Array(passi).fill(false));
  let battiti = validaBpm(bpm);
  const osservatori = new Set();

  /* Si scorre una copia: un osservatore può annullarsi mentre viene chiamato. */
  const avvisa = () => [...osservatori].forEach((fn) => fn());

  return Object.freeze({
    getGriglia: () => copia(griglia),

    setGriglia(nuova) {
      const valida = Array.isArray(nuova) && nuova.length === canali
        && nuova.every((riga) => Array.isArray(riga) && riga.length === passi);
      if (!valida) throw new RangeError(`griglia attesa: ${canali} x ${passi}`);
      griglia = copia(nuova);
      avvisa();
    },

    alterna(canale, passo) {
      const dentro = Number.isInteger(canale) && canale >= 0 && canale < canali
        && Number.isInteger(passo) && passo >= 0 && passo < passi;
      if (!dentro) throw new RangeError(`cella inesistente: ${canale}, ${passo}`);
      griglia[canale][passo] = !griglia[canale][passo];
      avvisa();
    },

    getBpm: () => battiti,

    setBpm(valore) {
      battiti = validaBpm(valore);
      avvisa();
    },

    osserva(fn) {
      osservatori.add(fn);
      return () => { osservatori.delete(fn); };
    }
  });
}

function validaBpm(valore) {
  const testo = typeof valore === 'string' ? valore.trim() : valore;
  const numero = testo === '' ? NaN : Number(testo);
  if (!(numero >= 30 && numero <= 300)) throw new RangeError(`bpm non valido: ${valore}`);
  return numero;
}

export function installa(spazio, nome, dipendenze, fabbrica) {
  if (Object.hasOwn(spazio, nome)) throw new Error(`il modulo ${nome} esiste già`);

  const mancanti = dipendenze.filter((d) => !Object.hasOwn(spazio, d));
  if (mancanti.length > 0) {
    throw new Error(`il modulo ${nome} richiede moduli non ancora installati: ${mancanti.join(', ')}`);
  }

  const modulo = fabbrica(...dipendenze.map((d) => spazio[d]));
  Object.defineProperty(spazio, nome, { value: modulo, enumerable: true });
  return modulo;
}
