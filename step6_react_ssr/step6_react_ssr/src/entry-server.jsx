/*
 * src/entry-server.jsx — Entry point SERVER
 *
 * Questo file viene eseguito in Node.js.
 * Non importa nulla che richieda window o AudioContext.
 * Esporta render(), chiamata da Express per ogni richiesta.
 *
 * renderToString() è sincrono: percorre l'albero JSX,
 * esegue ogni componente (senza useEffect), serializza in HTML.
 * L'output è una stringa HTML con data-reactid e data-react-checksum
 * che React userà lato client per verificare la corrispondenza.
 */
import { renderToString } from 'react-dom/server';
import App from './App.jsx';

export function render(url) {
  /*
   * ssrState è lo stato iniziale serializzato che il server calcola
   * e che viene "dehydratato" nell'HTML tramite window.__SSR_STATE__.
   * Il client lo legge e lo usa per inizializzare lo stato React
   * in modo identico a quello del server — prevenendo hydration mismatch.
   */
  const ssrState = {
    steps:      Array(16).fill(false).map((_,i)=>[0,4,8,12,2,6,10,14].includes(i)),
    soundTypes: ['kick','snare','hat','clap'].flatMap(t=>Array(4).fill(t)),
    bpm:        120,
  };

  const html = renderToString(<App ssrState={ssrState}/>);

  return { html, ssrState };
}
