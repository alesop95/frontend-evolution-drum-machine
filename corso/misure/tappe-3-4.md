# Misure delle tappe 3 e 4

Misure prese il 24 dicembre 2026 su una copia delle due tappe in una cartella temporanea fuori dal progetto. Le tappe originali non sono state modificate.

## Ambiente

| Strumento | Versione |
|---|---|
| Sistema | Windows 11 |
| Node.js | 26.15.1 |
| npm | 11.21.3 |
| browserify | 17.0.1 |
| watchify | 4.0.0 |
| webpack | 5.107.2 |
| webpack-cli | 5.1.4 |
| webpack-dev-server | 5.2.4 |
| @babel/core, @babel/preset-env, @babel/register | 7.29.7 |
| babel-loader | 9.2.1 |
| terser (portato da webpack) | 5.48.0 |
| browserslist | 4.28.2, con dati caniuse-lite segnalati dallo strumento come vecchi di 7 mesi |

Installazione con `npm ci --no-audit --no-fund`, una tappa alla volta, dai `package-lock.json` originali. Byte grezzi con `wc -c`, byte compressi con `gzip -9 -c FILE | wc -c`. Un KB qui vale 1.000 byte, un KiB 1.024.

## Pesi

| Artefatto | Comando | Byte grezzi | Byte gzip |
|---|---|---:|---:|
| Tappa 3, sorgenti concatenati | `cat src/index.js src/modules/*.js` | 20.146 | 5.887 |
| Tappa 3, bundle | `npm run build` | 20.909 | 6.233 |
| Tappa 3, bundle minificato | `terser dist/bundle.js -c -m` | 9.154 | 3.078 |
| Tappa 4, produzione | `npm run build` | 8.554 | 2.738 |
| Tappa 4, sviluppo senza server | `webpack --mode development` | 29.170 | 7.364 |
| Tappa 4, produzione per ES5 | target Babel `ie 11`, `target: ['web', 'es5']` | 12.007 | 3.607 |

Il riepilogo originale dichiara circa 15 KB per la tappa 3 e circa 8 KB per la tappa 4. Il secondo valore è confermato, il primo no: il bundle prodotto dal comando della tappa pesa 20,9 KB, perché Browserify conserva i commenti e non minifica. Il confronto fra 20.909 e 8.554 misura soprattutto la minificazione: a parità di minificatore il divario scende da 9.154 a 8.554 byte.

Il modulo `config.js`, con i commenti, contribuisce a tutti i valori non minificati. I sorgenti delle due tappe non sono identici riga per riga, quindi neppure 9.154 contro 8.554 isola il solo effetto del bundler.

## Prove unitarie

| Tappa | Comando | Esito |
|---|---|---|
| 3 | `npm test` | 9 superate, 0 fallite |
| 4 | `npm test` | 7 superate, 0 fallite |

## Tree shaking nella tappa 4

Ogni riga è una build di produzione su una variante temporanea dei sorgenti; si cerca nel bundle una stringa sentinella.

| Variante | La stringa è nel bundle? |
|---|---|
| Costante esportata da `config.js` e mai importata | no; il bundle resta di 8.554 byte |
| La stessa costante, build di sviluppo | sì |
| Modulo importato, nome mai usato, valore calcolato con `Object.fromEntries` | sì |
| La stessa variante con `"sideEffects": false` in `package.json` | no |
| Modulo CommonJS con `exports.nonUsato = ...` | no |
| Modulo CommonJS con `module.exports = { usato, nonUsato }` | sì |
| Metodo `reset()` della classe `DrumModel`, mai chiamato dall'applicazione | sì |

## Server di sviluppo della tappa 4

| Richiesta a `webpack serve --mode development` | Risposta |
|---|---|
| `/` | 200 |
| `/bundle.js` | 200, il bundle compilato in memoria |
| `/dist/bundle.js`, cioè l'indirizzo scritto in `index.html` | 404 se `dist` manca, altrimenti il file statico della build precedente |

Verificato anche in un browser: senza `dist` la pagina servita da `npm run dev` mostra 0 elementi `.step`. Corretto l'indirizzo dello script, ne mostra 16, e la modifica di `src/modules/ui.js` ricarica l'intera pagina: una proprietà di prova scritta su `window` sparisce e il passo acceso a mano torna spento. Con `publicPath: '/dist/'`, `static.watch: false` e `module.hot.accept('./audio.js', ...)` la modifica di `audio.js` conserva sia la proprietà sia il passo.

## Caricamento della tappa 2

Osservato in un browser servendo la cartella da `python -m http.server` su 127.0.0.1, una sola visita. I tempi sono indicativi, l'ordine degli avvii è il dato utile.

| File | Avvio (ms) | Fine (ms) |
|---|---:|---:|
| require.min.js (CDN) | 36 | 198 |
| main.js | 294 | 302 |
| ui.js | 320 | 331 |
| config.js | 369 | 379 |
| model.js | 370 | 383 |
| audio.js | 370 | 385 |

## Importazione inesistente nella tappa 4

`import { inti } from './modules/ui.js'` con `inti` usato nel file: `webpack --mode production` stampa un avviso, scrive il bundle e termina con codice 0. Se il nome sbagliato non viene usato, non compare neppure l'avviso. Con `module.parser.javascript.exportsPresence: 'error'` la build segnala un errore.
