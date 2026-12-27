# Contratto del corso

Regole comuni a chi scrive moduli, laboratori e strumenti. La cartella madre contiene le tappe originali `stepN_*/stepN_*/` (materiale di studio: si leggono, non si modificano, salvo il blocco "Aspetto comune" in coda ai CSS delle tappe 1-8) e, scritte per questo corso, `step9_react_vite_ts/`, la tappa contemporanea, e `step10_fullstack/`, che le aggiunge un server, un database e le rotte.

## Indice dei moduli

| N | File in `moduli/` | Parte | Tappa |
|---|---|---|---|
| 01 | `01-browser-come-piattaforma.md` | I Fondamenta | 0 |
| 02 | `02-eventi-event-loop-mvc.md` | I Fondamenta | 0 |
| 03 | `03-web-audio-sintesi.md` | I Fondamenta | 0 |
| 04 | `04-il-tempo-musicale.md` | I Fondamenta | 0 e 9 |
| 05 | `05-closure-module-pattern.md` | II Moduli | 1 |
| 06 | `06-amd-dipendenze-dichiarate.md` | II Moduli | 2 |
| 07 | `07-commonjs-bundle-test.md` | II Moduli | 3 |
| 08 | `08-es-modules-webpack.md` | II Moduli | 4 |
| 09 | `09-react-render-riconciliazione.md` | III React e rendering | 5 |
| 10 | `10-hook-effetti-chiusure.md` | III React e rendering | 5 |
| 11 | `11-ssr-hydration.md` | III React e rendering | 6 |
| 12 | `12-ssg-isr.md` | III React e rendering | 7 |
| 13 | `13-rsc-streaming.md` | III React e rendering | 8 |
| 14 | `14-typescript-dominio-reducer.md` | IV Progetto contemporaneo | 9 |
| 15 | `15-motore-audio-store-esterno.md` | IV Progetto contemporaneo | 9 |
| 16 | `16-design-system-accessibilita.md` | IV Progetto contemporaneo | 9 |
| 17 | `17-prove-misure-prestazioni.md` | IV Progetto contemporaneo | 9 |
| 18 | `18-spa-mpa-rotte.md` | V Dal client al sistema | 10 |
| 19 | `19-dati-remoti-cache.md` | V Dal client al sistema | 10 |
| 20 | `20-validazione-sicurezza.md` | V Dal client al sistema | 10 |
| 21 | `21-dal-commit-alla-produzione.md` | V Dal client al sistema | 10 |
| 22 | `22-progetto-finale.md` | V Dal client al sistema | 9 e 10 |
| 23 | `23-jquery-e-i-plugin.md` | VI Le tappe ponte | Ponte A, fra 0 e 1 |
| 24 | `24-backbone-mvc-eventi.md` | VI Le tappe ponte | Ponte B, fra 3 e 4 |
| 25 | `25-react-classi-redux.md` | VI Le tappe ponte | Ponte C, fra 4 e 5 |
| 26 | `26-segnali-compilatori.md` | VI Le tappe ponte | Ponte D, fra 8 e 9 |
| 27 | `27-piattaforma-nativa.md` | VI Le tappe ponte | Ponte E, dopo la 10 |

## Tappe ponte

Le undici tappe saltano alcuni passaggi storici. `tappe-ponte/` li colma con cinque macchine complete, che non cambiano la numerazione da 0 a 10: `a-jquery`, `b-backbone`, `c-redux`, `d-segnali`, `e-piattaforma`. Regole comuni:

- Comportamento e testi sono quelli della tappa 0: sedici canali, sedici tasti, motivo iniziale sui passi 0, 2, 4, 6, 8, 10, 12, 14, spia sul canale che suona, muto, tempo 60-200, manopole trascinabili, oscilloscopio, barra di stato, stessi suoni. Gli identificatori e le classi dell'HTML sono gli stessi.
- `style.css` è una copia esatta, byte per byte, di `step0_vanilla/step0_vanilla/style.css`. Regole in più, se servono, stanno in `aggiunte.css`, con il motivo in un commento, e non cambiano l'aspetto.
- Le librerie sono copiate in `librerie/` oppure incluse nella build: nessuna risorsa di rete durante l'uso. La versione e la licenza sono nel README.
- Chi ha una build consegna sorgenti, `package.json`, `package-lock.json` e `dist/` con indirizzi relativi (`base: './'`). `node_modules` non si consegna.
- Il temporizzatore resta `setInterval`, come nelle tappe 0-8, salvo nel ponte E, che pianifica sull'orologio audio.
- Ogni ponte ha `README.md` breve e `prova.test.mjs` con `node:test` sulla parte che si può provare senza browser.

## Lettore

Sa programmare e conosce le basi del web, vuole capire in profondità il perché. Il corso è progressivo: un modulo usa solo concetti già introdotti e dice da dove riparte.

## Forma di un modulo

Front matter YAML con `titolo`, `parte`, `tappa`, `durata` (minuti stimati di studio, numero), `prerequisiti` (lista di numeri di modulo), `covers-paths` (lista di file del progetto di cui parla). Poi, in quest'ordine e con questi titoli di secondo livello:

`# N. Titolo`, un paragrafo che dice la domanda a cui il modulo risponde; `## Che cosa saprai fare`; `## Il problema`; due o più sezioni di spiegazione con titolo proprio; `## Esperimento guidato` (passi da fare sul codice vero, con che cosa osservare e perché); `## Errori frequenti`; `## Laboratorio`; `## Domande di verifica` (4-6, ognuna con risposta in `<details><summary>Risposta</summary>`, riga vuota, testo, riga vuota, `</details>`); `## Limite e passo successivo`; `## Fonti`.

Lunghezza indicativa 1.500-2.300 parole più il codice. Il codice citato è quello reale, copiato dal file e dichiarato così: ` ```js title="step5_react_csr/step5_react_csr/src/App.jsx" `. Un estratto inventato si titola `title="esempio"`. Se la tappa originale o il suo README affermano qualcosa di falso, impreciso o non funzionante, il modulo lo dice e lo spiega in una sezione `## Che cosa correggere nella tappa originale`, prima dell'esperimento, dopo averlo verificato sul codice.

## Stile

Italiano, registro tecnico discorsivo. Niente emoji, niente trattini lunghi (solo `-`), niente grassetto nella prosa, corsivo per i termini nuovi, acronimi spiegati in note a piè di pagina `[^nome]`. Elenchi numerati solo per i passi di una procedura e per le domande. Un paragrafo per riga sorgente. Niente ragioni storiche inventate: ciò che non è verificato si marca come lettura dell'autore. Nessun numero di prestazioni senza dire come è stato misurato. In `## Fonti` solo documentazione ufficiale o specifiche con URL di cui si è sicuri (MDN, react.dev, nextjs.org, tc39, w3.org, webpack.js.org, nodejs.org, vite.dev).

## Laboratori

`laboratori/NN-slug/` con `esercizio.mjs` (firme, commenti di consegna, corpi da completare), `soluzione.mjs` (stesse esportazioni), `prova.test.mjs`. La prova usa solo `node:test` e `node:assert/strict` e sceglie il file così:

```js
const { nome } = await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');
```

Requisito: con `SOLUZIONE=1` tutto verde, senza variabile almeno un fallimento per esercizio e nessun blocco infinito. Nessuna dipendenza npm. Il modulo riporta il comando per PowerShell, da `corso/`: `node --test laboratori/NN-slug/prova.test.mjs`, e per la soluzione `$env:SOLUZIONE=1; node --test ...; Remove-Item Env:SOLUZIONE`.

## Sito

`strumenti/costruisci.mjs` rende `moduli/*.md` in `sito/*.html`, leggibile da `file://`: quindi script classici, nessun modulo ES e nessuna risorsa di rete. Markdown GFM, note, `<details>`, blocchi con `title`. I collegamenti fra moduli si scrivono verso il file `.md` e diventano `.html`. Le immagini si scrivono relative a `moduli/`, che sta alla stessa profondità di `sito/`.

Dimostrazioni interattive, da inserire su una riga propria come `<div data-demo="NOME"></div>`: `inviluppo` (modulo 03, inviluppo di ampiezza regolabile e ascoltabile), `jitter` (modulo 04, setInterval contro pianificazione anticipata sotto carico del thread), `riconciliazione` (modulo 09, due alberi e le operazioni DOM risultanti, con e senza chiavi stabili), `cascata` (moduli 11, 12, 13, linea del tempo CSR, SSR, SSG, RSC con rete e CPU regolabili; è un modello didattico, non una misura, e lo dichiara).

## Regole di lavoro

Si scrive solo dentro `corso/` nei file assegnati. Prove di build e `npm install` delle tappe originali si fanno su una copia nella scratchpad su C:, una alla volta: la macchina ha 8 GB di RAM quasi pieni. Nessun comando git. Non si avvia Chrome di sistema per automatismi. Si fermano solo i processi avviati da sé.
