/* Laboratorio 07 - soluzione */

/*
 * Fornita: percorsi letterali passati a require() in un sorgente CommonJS.
 * Commenti e stringhe vengono riconosciuti per primi, così un require scritto
 * dentro un commento non conta. Resta un'approssimazione: non riconosce i
 * letterali di espressione regolare, né i require dentro un template literal.
 * Un bundler vero costruisce l'albero sintattico.
 */
export function trovaRequire(sorgente) {
  const pezzi = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|\brequire\(\s*(['"])([^'"\n]+)\1\s*\)|(['"`])(?:\\[\s\S]|(?!\3)[^\\])*\3/g;
  return [...sorgente.matchAll(pezzi)].map((m) => m[2]).filter(Boolean);
}

export function risolvi(richiedente, richiesta) {
  if (!/^\.\.?\//.test(richiesta)) throw new Error(`percorso non relativo: ${richiesta}`);
  const parti = richiedente.split('/').slice(0, -1);
  for (const pezzo of richiesta.split('/')) {
    if (pezzo === '.' || pezzo === '') continue;
    if (pezzo === '..') {
      if (parti.length === 0) throw new Error(`${richiesta} esce dalla radice`);
      parti.pop();
    } else {
      parti.push(pezzo);
    }
  }
  const percorso = parti.join('/');
  return percorso.endsWith('.js') ? percorso : `${percorso}.js`;
}

export function impacchetta(file, ingresso) {
  const tabella = new Map();

  function raccogli(percorso, richiedente) {
    if (tabella.has(percorso)) return;
    if (!Object.hasOwn(file, percorso)) {
      throw new Error(`${percorso} non trovato, richiesto da ${richiedente}`);
    }
    const mappa = {};
    tabella.set(percorso, mappa);
    for (const richiesta of trovaRequire(file[percorso])) {
      mappa[richiesta] = risolvi(percorso, richiesta);
      raccogli(mappa[richiesta], percorso);
    }
  }
  raccogli(ingresso, 'ingresso');

  /* Il ritorno a capo prima di } chiude un eventuale commento // finale. */
  const voci = [...tabella].map(([percorso, mappa]) =>
    `${JSON.stringify(percorso)}: [function (module, exports, require) {\n${file[percorso]}\n}, ${JSON.stringify(mappa)}]`);

  return `(function (moduli) {
  var cache = Object.create(null);
  function carica(id) {
    if (cache[id]) return cache[id].exports;
    var module = cache[id] = { exports: {} };
    var fabbrica = moduli[id][0], mappa = moduli[id][1];
    fabbrica.call(module.exports, module, module.exports, function (richiesta) {
      if (!Object.prototype.hasOwnProperty.call(mappa, richiesta)) {
        throw new Error('modulo non incluso nel bundle: ' + richiesta);
      }
      return carica(mappa[richiesta]);
    });
    return module.exports;
  }
  return carica(${JSON.stringify(ingresso)});
})({
${voci.join(',\n')}
})`;
}

export function creaSequencer({ modello, audio, pianifica, annulla }) {
  let timer = null;

  function passo() {
    modello.advanceClock();
    const i = modello.getActiveIndex();
    if (!modello.isMuted() && modello.isStepActive(i)) audio.trigger(modello.getSoundType(i));
  }

  const programma = () => { timer = pianifica(passo, Math.round(60000 / modello.getBpm())); };

  return {
    avvia() {
      if (modello.isPlaying()) return;
      modello.setPlaying(true);
      programma();
    },
    ferma() {
      if (!modello.isPlaying()) return;
      annulla(timer);
      timer = null;
      modello.setPlaying(false);
      modello.resetClock();
    },
    cambiaBpm(valore) {
      modello.setBpm(valore);
      if (!modello.isPlaying()) return;
      annulla(timer);
      programma();
    }
  };
}
