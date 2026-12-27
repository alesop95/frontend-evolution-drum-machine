/*
 * src/main.jsx — Entry point React
 *
 * ReactDOM.createRoot() è l'API React 18 che monta l'applicazione
 * nel div#root dell'HTML shell. Da questo punto in poi React
 * controlla interamente il contenuto di quel div.
 *
 * Confronto con gli step precedenti:
 *   Step 0-4:  document.addEventListener('DOMContentLoaded', init)
 *              init() costruiva il DOM imperativo nodo per nodo
 *
 *   Step 5:    ReactDOM.createRoot(root).render(<App />)
 *              React costruisce il Virtual DOM da JSX e lo sincronizza
 *              con il DOM reale in modo efficiente
 *
 * StrictMode esegue ogni componente due volte in sviluppo
 * per rilevare side effects non intenzionali. In produzione
 * non ha effetto sul comportamento né sulle performance.
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
