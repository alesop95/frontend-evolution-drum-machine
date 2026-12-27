# Misure delle tappe 5-8

Data: 24 dicembre 2026. Windows 11, Node.js 26.15.1, npm 11.21.3. Le tappe sono state copiate in una cartella temporanea su C: e costruite lì, una alla volta, con `NEXT_TELEMETRY_DISABLED=1`. I file originali non sono stati modificati.

## Versioni installate da `npm ci`

| Tappa | React e react-dom | Strumento |
|---|---|---|
| 5 | 18.3.1 | Vite 5.4.21 |
| 6 | 18.3.1 | Vite 5.4.21, Express 4 |
| 7 | 18.3.1 | Next.js 14.2.35 |
| 8 | 18.3.1 | Next.js 14.2.35 |

## JavaScript che arriva al browser

Comandi: `npm ci` e `npm run build` in ogni tappa. Per ogni pagina si sono sommati i file indicati dai tag `<script src>` dell'HTML prodotto, esclusi quelli con `nomodule`, che i browser moderni non scaricano. Gzip con `zlib.gzipSync`, livello 9, file per file. I kB sono migliaia di byte.

| Tappa | Dichiarato nel riepilogo | Grezzo | Gzip | Brotli |
|---|---|---|---|---|
| 5 React CSR | ~150 KB | 151,7 kB | 49,0 kB | 42,9 kB |
| 6 React SSR, corretta | ~150 KB | 151,2 kB | 48,8 kB | 42,7 kB |
| 7 Next SSG | ~80 KB | 309,4 kB | 90,1 kB | 77,9 kB |
| 8 Next RSC | ~60 KB | 309,4 kB | 90,1 kB | 77,9 kB |

I valori dichiarati per le tappe 5 e 6 corrispondono al peso grezzo, quelli per 7 e 8 si avvicinano solo al peso compresso: la tabella del riepilogo confronta grandezze diverse. A parità di unità il verso si inverte, e le tappe 7 e 8 mandano al browser circa il doppio del JavaScript della tappa 5. Nel dettaglio, per 7 e 8:

| File | Tappa 7, grezzo / gzip (byte) | Tappa 8, grezzo / gzip (byte) |
|---|---|---|
| `fd9d1056-*.js` (condiviso) | 172.834 / 53.637 | 172.834 / 53.637 |
| `117-*.js` (condiviso) | 124.578 / 31.836 | 124.364 / 31.735 |
| `webpack-*.js` | 3.446 / 1.642 | 3.446 / 1.642 |
| `main-app-*.js` | 461 / 218 | 461 / 218 |
| `app/page-*.js` (codice della pagina) | 8.125 / 2.793 | 8.310 / 2.840 |
| `polyfills-*.js` (`nomodule`, escluso) | 112.594 / 39.520 | 112.594 / 39.520 |

Il codice della pagina nella tappa 8 è di 185 byte più grande di quello della tappa 7: `PresetsPanel` e `BuildInfo` non ci sono, ma si sono aggiunti `PresetButton` e il listener di `load-preset`. L'HTML della tappa 8 contiene inoltre 5.665 caratteri di script in linea, quasi tutti payload RSC; quello della tappa 7 ne contiene 4.584.

## Esito delle build

| Tappa | `npm run build` | Nota |
|---|---|---|
| 5 | riuscita | |
| 6 | fallita, codice 1 | `Unable to parse HTML; parse5 error code nested-comment`, `index.html:12` |
| 6 corretta | riuscita | tolti i segnaposto dal commento di testa di `index.html` |
| 7 | riuscita | `/` statica, HTML in `out/` |
| 8 | riuscita | `/` statica (`○`), quindi nessuno streaming in produzione |

Anche `npm run dev` della tappa 6 risponde 500 a ogni richiesta, con lo stesso errore. La misura della tappa 6 riguarda perciò la copia corretta.

Le tappe 7 e 8 si costruiscono con Node 26 perché Node riconosce la sintassi ES di `next.config.js` in un progetto senza `"type": "module"`. Con `NODE_OPTIONS=--no-experimental-detect-module`, provato sulla tappa 7, la build fallisce: `Failed to load next.config.js`. Correzione: rinominare il file in `next.config.mjs`.

## Conteggio dei render nella tappa 5

Metodo: il sorgente della tappa viene impacchettato con esbuild, inserendo un contatore nella prima riga di `App`, `StepButton`, `TuneChannel` e in `AudioEngine.trigger` (che non suona), e montato in jsdom 26 con react-dom 18.3.1. `setInterval` è sostituito da una funzione chiamata a mano, un tick per volta. Le mutazioni si contano con `MutationObserver` su `#root`. Sono conteggi, non tempi: non dipendono dalla velocità della macchina.

| Operazione, build di produzione | `StepButton` eseguiti, codice originale | `StepButton` eseguiti, `onClick` stabile | Mutazioni DOM, in entrambi i casi |
|---|---|---|---|
| tick a regime | 16 | 2 | 5 |
| click su un passo | 16 | 1 | 1 |
| play | 16 | 0 | 5 |

Il `memo` di `StepButton` non salta quindi nessun render: `App.jsx:114` crea una funzione nuova per ogni bottone a ogni render. Nella variante stabile `App` passa `onClick={toggleStep}` e il bottone chiama `onClick(index)`. `TuneChannel`, che riceve `onCycle={cycleSoundType}`, passa da 16 a 2 già nel codice originale. Le cinque mutazioni del tick sono due classi di passo, due classi di LED e il testo del contatore.

## StrictMode nella tappa 5

Stesso metodo, con React in modalità sviluppo e lo `<StrictMode>` di `main.jsx`.

| Prova | Produzione | Sviluppo con StrictMode |
|---|---|---|
| `Audio.trigger` al primo tick su un passo acceso | 1 | 1 |
| `Audio.trigger` al terzo tick, passo acceso | 1 | 2 |
| Passi accesi prima di mute, dopo mute, dopo unmute | 7, 0, 7 | 7, 0, 0 |

I passi accesi sono 7 e non 8 perché la prova ne aveva già spento uno con un click. A pagina appena caricata, nel browser con Vite in sviluppo, il primo ciclo di muto dà invece 8, 0, 8 e i successivi 0: il difetto compare dal secondo ciclo.

La seconda riga viene dall'effetto collaterale nell'aggiornatore di `setActiveIndex`; la terza da quello in `setMuted`, che alla seconda esecuzione legge un backup già azzerato.

Con le correzioni proposte nel modulo 10 (indice corrente in un ref, suono fuori dall'aggiornatore, `toggleMute` che cambia solo `muted`) lo sviluppo dà 1 suono per tick e 7, 7, 7 passi accesi. Lo stop, in produzione, esegue `App` 2 volte e `StepButton` 32: il secondo giro è causato da `setActiveIndex(-1)` dentro l'effetto.

## Hydration della tappa 6

HTML preso dal server di sviluppo della copia corretta, idratato in jsdom.

| Variante | Errori segnalati da React | L'`h1` del server resta nel documento |
|---|---|---|
| `App` sul server, `HydratedApp` sul client (originale) | 425, 418, 423 in produzione; gli stessi in chiaro in sviluppo | no |
| Un solo `App` condiviso, inizializzato da `ssrState` | nessuno | sì |

## Consegna della pagina nelle tappe 7 e 8

Richieste a `next start` in locale, tempi in millisecondi dal client di prova: valgono per l'ordine degli arrivi, non come misura di prestazioni.

- Tappa 8 originale: `x-nextjs-cache: HIT`, `content-length: 12032`, un solo blocco con preset e informazioni già dentro.
- Tappa 8 con `export const dynamic = 'force-dynamic'`: `transfer-encoding: chunked`; seconda richiesta con guscio a 81 ms, informazioni a 122-139 ms, preset a 187 ms.
- Tappa 7 con `output: 'export'` e `revalidate = 5`: la build riesce senza avvisi e produce gli stessi file statici. `next start` si rifiuta di partire: `"next start" does not work with "output: export" configuration`.
- Tappa 7 senza `output` e con `revalidate = 5`: `HIT`, poi dopo 7 secondi `STALE`, e la richiesta successiva riceve la pagina rigenerata, di nuovo `HIT`. Intestazione `s-maxage=5, stale-while-revalidate`.

## Prove aggiuntive sulle tappe 7 e 8

Tappa 7 senza `output: 'export'`, con `revalidate = 5` e un errore provocato in `getBuildTimeData` dopo l'avvio: il server ha continuato a rispondere 200 con la pagina precedente, con `x-nextjs-cache` `STALE` o `HIT`. Rimosso il guasto, è tornata ad aggiornarsi.

Tappa 8 con `force-dynamic` e attesa dei preset portata a 3 secondi: primo byte a 0,18 secondi, risposta completa a 3,15 secondi. Caricando la pagina in un riquadro del browser e simulando un click su play, il pulsante era già attivo al primo controllo utile, a 227 ms, con il segnaposto dei preset ancora presente; il segnaposto è scomparso fra 3,0 e 3,2 secondi.

Passando al bottone client l'intero oggetto del preset, un campo `note` mai mostrato a schermo compare nel payload della pagina. Passando una funzione a `DrumMachineClient` la build fallisce con `Event handlers cannot be passed to Client Component props`.
