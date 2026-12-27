/*
 * createStore porta il segno @deprecated dalla 4.2: è un invito a Redux Toolkit, non un avviso a
 * runtime. legacy_createStore è la stessa funzione senza il segno.
 */
import {
  applyMiddleware, combineReducers, compose, legacy_createStore as createStore,
} from 'redux';
import * as riduttori from './riduttori/index.js';
import creaOrologio from './middleware/orologio.js';
import creaSuono from './middleware/suono.js';

export default function creaNegozio(motore) {
  // Se l'estensione Redux DevTools è installata, si inserisce qui e registra ogni azione.
  const componi = window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__ || compose;
  return createStore(
    combineReducers({ ...riduttori }),
    componi(applyMiddleware(creaOrologio(), creaSuono(motore))),
  );
}
