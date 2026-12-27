/* Laboratorio 18 - Soluzione di riferimento. */

const segmenti = (percorso) => {
  const parti = percorso.split('/').slice(1);
  if (parti.length > 1 && parti.at(-1) === '') parti.pop(); // una sola barra finale è tollerata
  return parti;
};

export function trovaRotta(rotte, percorso) {
  if (!percorso.startsWith('/')) return null;
  const parti = segmenti(percorso);
  let migliore = null;

  for (const { nome, modello } of rotte) {
    const attesi = segmenti(modello);
    if (attesi.length !== parti.length) continue;
    const parametri = {};
    const peso = [];
    const combacia = attesi.every((atteso, i) => {
      if (!atteso.startsWith(':')) {
        peso.push(1);
        return atteso === parti[i];
      }
      peso.push(0);
      if (parti[i] === '') return false;
      try {
        parametri[atteso.slice(1)] = decodeURIComponent(parti[i]);
        return true;
      } catch {
        return false; // "%E0%A4" non è una sequenza valida: la rotta non esiste
      }
    });
    if (!combacia) continue;
    // Le stringhe hanno la stessa lunghezza, quindi l'ordine alfabetico è quello dei segmenti.
    const punteggio = peso.join('');
    if (!migliore || punteggio > migliore.punteggio) migliore = { nome, parametri, punteggio };
  }
  return migliore && { nome: migliore.nome, parametri: migliore.parametri };
}

export function decidi({ metodo, percorso, accept = '' }, esisteFile) {
  if (percorso === '/api' || percorso.startsWith('/api/')) return { tipo: 'api' };
  if (metodo !== 'GET' && metodo !== 'HEAD') return { tipo: 'errore', stato: 405 };

  const conImpronta = percorso.startsWith('/assets/');
  if (percorso !== '/' && esisteFile(percorso)) {
    return {
      tipo: 'file',
      percorso,
      cache: conImpronta ? 'public, max-age=31536000, immutable' : 'no-cache',
    };
  }
  if (conImpronta) return { tipo: 'errore', stato: 404 };

  const vuoleHtml = accept.split(',').some((voce) => voce.split(';')[0].trim().toLowerCase() === 'text/html');
  if (!vuoleHtml) return { tipo: 'errore', stato: 404 };
  return { tipo: 'ripiego', percorso: '/index.html', cache: 'no-cache' };
}

export function vaIntercettato(clic, collegamento, posizione) {
  if (clic.annullato || clic.pulsante !== 0) return false;
  if (clic.ctrl || clic.meta || clic.shift || clic.alt) return false;
  if (collegamento.download) return false;
  if (collegamento.target && collegamento.target !== '_self') return false;

  const qui = new URL(posizione);
  const la = new URL(collegamento.href, qui);
  if (la.origin !== qui.origin) return false;
  if (la.pathname === '/api' || la.pathname.startsWith('/api/')) return false;
  // Un frammento nella stessa pagina è lavoro del browser: scorre e sposta il punto di partenza del focus.
  // Si guarda href e non hash, che per '#', il classico "torna su", è vuoto.
  return !(la.href.includes('#') && la.pathname === qui.pathname && la.search === qui.search);
}
