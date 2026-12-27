# Tappe riparate

Copie delle sole tappe originali che, così come sono distribuite, non si avviano. La correzione è la minima che le fa partire: gli altri difetti restano, perché i moduli li usano come materiale di studio.

| Tappa | Guasto nell'originale | Correzione |
|---|---|---|
| `step1_module_pattern` | Il commento HTML non viene chiuso; il resto della pagina, stile compreso, sta in testa a `script.js` | Pagina ricomposta e divisa in `index.html`, `style.css` e `script.js` |
| `step3_commonjs_browserify` | `index.html` chiede `dist/bundle.js`, dichiarato già compilato ma assente | Aggiunto `dist/bundle.js`, prodotto da `npm run build`: la pagina si apre con un doppio clic. I sorgenti sono invariati |
| `step4_webpack_es6` | Manca `dist/bundle.js`; con `npm run dev` lo stesso indirizzo risponde 404 e, una volta corretto, ogni modifica ricarica la pagina | Aggiunto `dist/bundle.js`; in `webpack.config.js` `devMiddleware.publicPath` vale `/dist/` e `static.watch` è `false`; in `src/modules/ui.js` c'è `module.hot.accept` per `audio.js`, il solo modulo che si sostituisce a caldo. Prima di `npm run dev` serve `npm ci` |
| `step6_react_ssr` | I segnaposto citati dentro un commento HTML lo chiudono in anticipo, quindi build e sviluppo falliscono; `npm run preview` cerca `server/prod-server.js`, che non esiste | Segnaposto tolti dal commento di `index.html`; aggiunto `server/prod-server.js`. L'errore di hydration in console è dell'originale e resta: lo studia il modulo 11 |

La tappa 7 si costruisce ma `npm start` fallisce, perché `next start` non accetta `output: 'export'`. Non serve una copia: dopo `npm run build` la cartella `out` si serve con `npx serve@latest out`.
