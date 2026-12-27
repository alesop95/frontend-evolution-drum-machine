/* Laboratorio 21 - Soluzione di riferimento. */

const LETTORI = {
  testo: (grezzo) => ({ valore: grezzo }),
  intero: (grezzo, { min = -Infinity, max = Infinity }) => {
    if (!/^-?\d+$/.test(grezzo)) return { problema: 'atteso un numero intero' };
    const valore = Number(grezzo);
    return valore < min || valore > max ? { problema: `atteso un valore fra ${min} e ${max}` } : { valore };
  },
  scelta: (grezzo, { valori }) =>
    valori.includes(grezzo) ? { valore: grezzo } : { problema: `valori ammessi: ${valori.join(', ')}` },
};

export function leggiAmbiente(schema, ambiente) {
  const configurazione = {};
  const problemi = [];
  for (const [nome, regola] of Object.entries(schema)) {
    const grezzo = ambiente[nome];
    if (grezzo === undefined || grezzo.trim() === '') {
      if ('predefinito' in regola) configurazione[nome] = regola.predefinito;
      else problemi.push(`${nome}: manca`);
      continue;
    }
    const { valore, problema } = LETTORI[regola.tipo](grezzo, regola);
    if (problema) problemi.push(`${nome}: ${problema}, ricevuto ${regola.segreto ? '[nascosto]' : `"${grezzo}"`}`);
    else configurazione[nome] = valore;
  }
  if (problemi.length) throw new Error(`Ambiente non valido\n${problemi.join('\n')}`);
  return Object.freeze(configurazione);
}

export function maschera(messaggio, segreti) {
  // Dal più lungo: se un segreto ne contiene un altro, il corto lascerebbe scoperto il resto.
  const alternative = segreti
    .filter((s) => s !== '')
    .sort((a, b) => b.length - a.length)
    .map((s) => s.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&'));
  if (alternative.length === 0) return messaggio;
  // Una passata sola: con una per segreto, la seconda guarderebbe anche dentro i segnaposto della prima.
  // Limite: di due segreti che si accavallano nel testo si copre il primo, e del secondo resta la coda.
  return messaggio.replace(new RegExp(alternative.join('|'), 'g'), '[nascosto]');
}

export function creaArresto({ chiudiServer, risorse, orologio, limite, esci, registra }) {
  let inCorso = null;
  let uscito = false;

  const termina = (codice) => {
    if (uscito) return;
    uscito = true;
    esci(codice);
  };

  async function esegui() {
    const timer = orologio.imposta(() => {
      registra('tempo scaduto');
      termina(1);
    }, limite);
    let codice = 0;
    const passi = [{ nome: 'server', chiudi: chiudiServer }, ...[...risorse].reverse()];
    for (const { nome, chiudi } of passi) {
      if (uscito) return;
      try {
        await chiudi();
        if (!uscito) registra(`chiuso ${nome}`);
      } catch {
        codice = 1;
        registra(`errore ${nome}`);
      }
    }
    orologio.annulla(timer);
    termina(codice);
  }

  return {
    pronto: () => inCorso === null,
    // La sequenza parte un istante dopo l'assegnazione: chi legge pronto(), o richiama arresta(), mentre
    // il server si chiude trova già l'arresto in corso.
    arresta: () => (inCorso ??= Promise.resolve().then(esegui)),
  };
}
