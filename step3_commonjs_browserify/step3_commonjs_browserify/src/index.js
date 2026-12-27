/*
 * src/index.js — Entry point dell'applicazione
 *
 * In CommonJS l'entry point è un modulo ordinario.
 * Non c'è nulla di speciale nella sintassi: è require() come gli altri.
 * Browserify legge questo file come punto di partenza e segue
 * ricorsivamente tutti i require() che trova, producendo dist/bundle.js.
 *
 * Questo file ha una sola responsabilità: comporre i moduli
 * e avviare l'applicazione. Non contiene logica applicativa.
 *
 * Confronto con Step 2 (AMD — js/main.js):
 *
 *   AMD:      requirejs.config({paths:{...}});
 *             require(['ui'], function(UI) { UI.init(); });
 *             // RequireJS gestisce il caricamento a runtime
 *
 *   CommonJS: var UI    = require('./modules/ui');
 *             var Audio = require('./modules/audio');
 *             document.addEventListener('DOMContentLoaded', function() {
 *               UI.init(Audio);
 *             });
 *             // Browserify gestisce il caricamento a compile time
 *
 * La differenza fondamentale: in AMD l'ordine di caricamento è
 * risolto a runtime dal browser. In CommonJS è risolto a compile time
 * da Browserify. Il bundle prodotto non ha dipendenze dinamiche:
 * è un file autonomo che il browser esegue linearmente.
 */
'use strict';

var UI    = require('./modules/ui');
var Audio = require('./modules/audio');

/*
 * DOMContentLoaded assicura che il DOM sia disponibile
 * prima che init() tenti di selezionare elementi.
 * In AMD questo era gestito implicitamente dal caricamento asincrono;
 * con il bundle sincrono è necessario esplicitarlo.
 */
document.addEventListener('DOMContentLoaded', function() {
  UI.init(Audio);
});
