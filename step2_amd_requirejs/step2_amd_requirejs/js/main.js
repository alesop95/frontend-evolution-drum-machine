/*
 * js/main.js — Entry point AMD
 *
 * RequireJS carica questo file per primo (data-main="js/main" nell'HTML).
 * requirejs.config() definisce i percorsi dei moduli e le dipendenze
 * di librerie esterne (shim). Da qui in poi non serve più conoscere
 * l'ordine di caricamento: RequireJS lo gestisce autonomamente.
 *
 * Confronto con Step 1 (Module Pattern):
 *   Step 1: <script src="config.js"></script>
 *           <script src="model.js"></script>   ← ordine obbligatorio
 *           <script src="audio.js"></script>
 *           <script src="ui.js"></script>
 *
 *   Step 2: <script data-main="js/main" src="require.js"></script>
 *           ← un solo tag; RequireJS risolve tutto il resto
 */
requirejs.config({
  baseUrl: 'js',

  /*
   * paths mappa nomi logici a URL fisici.
   * Un modulo che dichiara require(['audio'], ...) non sa
   * dove fisicamente si trova audio.js — lo sa solo main.js.
   * Questo è il disaccoppiamento tra identità del modulo e
   * sua posizione nel filesystem.
   */
  paths: {
    config: 'modules/config',
    model:  'modules/model',
    audio:  'modules/audio',
    ui:     'modules/ui'
  }
});

/*
 * require() è la chiamata che avvia l'applicazione.
 * Dichiara le dipendenze di primo livello; RequireJS
 * costruisce il grafo completo leggendo i define() di
 * ciascun modulo ricorsivamente.
 */
require(['ui'], function(UI) {
  UI.init();
});
