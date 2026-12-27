/*
 * src/index.js — Entry point ES6
 *
 * import è statico: Webpack analizza queste dichiarazioni a compile time
 * per costruire il grafo dei moduli e applicare tree shaking.
 * A differenza di require() di CommonJS, import non può apparire
 * condizionalmente dentro un if — deve stare al top level del file.
 * Questo vincolo è ciò che rende possibile l'analisi statica.
 *
 * La differenza rispetto a Step 3 (CommonJS):
 *   Step 3: var UI = require('./modules/ui');    // dinamico, runtime
 *   Step 4: import { init } from './modules/ui.js';  // statico, compile time
 */
import { init } from './modules/ui.js';

document.addEventListener('DOMContentLoaded', init);
