// @ts-check
import { DrumMachine } from '#macchina/elemento.js';

customElements.define('drum-machine', DrumMachine);

// La macchina funziona anche senza: il service worker serve solo a riaprirla quando la rete manca.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((errore) => {
    console.info('Uso senza rete non disponibile:', errore.message);
  });
}
