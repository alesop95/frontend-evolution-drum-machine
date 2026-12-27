---
titolo: Generazione statica, cache e rivalidazione
parte: III React e rendering
tappa: 7
durata: 110
prerequisiti: [8, 9, 10, 11]
covers-paths:
  - step7_nextjs_ssg/step7_nextjs_ssg/next.config.js
  - step7_nextjs_ssg/step7_nextjs_ssg/package.json
  - step7_nextjs_ssg/step7_nextjs_ssg/app/layout.jsx
  - step7_nextjs_ssg/step7_nextjs_ssg/app/page.jsx
  - step7_nextjs_ssg/step7_nextjs_ssg/components/DrumMachineClient.jsx
  - step7_nextjs_ssg/step7_nextjs_ssg/README.md
---

# 12. Generazione statica, cache e rivalidazione

Se una pagina è uguale per tutti, quando conviene calcolarla: a ogni richiesta, una volta per sempre o ogni tanto? Le risposte hanno nomi diversi, SSR, SSG e ISR, ma sono punti sulla stessa scala: quanto si accetta che il contenuto sia vecchio in cambio di non ricalcolarlo. Questo modulo tratta la generazione statica come una cache e impara a leggerla come tale, con orologi, scadenze e invalidazioni.

## Che cosa saprai fare

- Collocare SSR, SSG e ISR in base a chi esegue il render e quando.
- Descrivere che cosa riceve ogni visitatore attorno alla scadenza di una pagina.
- Leggere un'intestazione `Cache-Control` con `s-maxage` e `stale-while-revalidate`.
- Riconoscere quando `output: 'export'` e ISR si escludono.
- Dire quali cache predefinite cambiano fra Next.js 14, 15 e 16.

## Il problema

Il server della tappa 6 esegue React per ogni visita. La pagina iniziale della drum machine è però sempre identica: stesso pattern, stesso tempo, stessi suoni. Mille visite producono mille volte la stessa stringa. Quel lavoro consuma processore, allunga il primo byte e richiede un processo Node sempre acceso.

L'osservazione è semplice. Se il risultato non dipende dalla richiesta, si può calcolare prima della richiesta. La difficoltà arriva subito dopo: il risultato dipende dai dati, e i dati cambiano.

## Generare al momento della build

Con la *generazione statica*, o SSG[^ssg], `next build` esegue i componenti e scrive l'HTML su disco. A ogni visita si consegna un file. Una CDN[^cdn] può tenerne una copia vicino a chi legge, senza eseguire nulla.

La pagina della tappa è una funzione asincrona, eseguita dalla build:

```jsx title="step7_nextjs_ssg/step7_nextjs_ssg/app/page.jsx"
export default async function HomePage() {
  // ...
  const data = await getBuildTimeData();
```

I dati contengono `new Date().toISOString()`. Nell'HTML finisce l'istante della build, e resterà quello finché non se ne fa un'altra. È un modo pratico per vedere la staticità: ricaricando, l'ora non cambia.

L'output della build marca la rotta con `○ (Static)`. Con `output: 'export'` il risultato è la cartella `out/`: HTML, JavaScript, CSS, un file per le navigazioni, nessun server.

```js title="step7_nextjs_ssg/step7_nextjs_ssg/next.config.js"
  output: 'export',
```

### Che cosa non cambia per il browser

L'HTML arriva pieno, poi segue la hydration del modulo 11. Il visitatore scarica il JavaScript come prima, anzi di più. Ecco le misure, prese sommando gli script della pagina ed escludendo i polyfill per vecchi browser (`misure/tappe-5-8.md`):

| Tappa | Dichiarato | Grezzo | Gzip |
|---|---|---|---|
| 5 CSR | ~150 KB | 151,7 kB | 49,0 kB |
| 6 SSR, riparata | ~150 KB | 151,2 kB | 48,8 kB |
| 7 SSG | ~80 KB | 309,4 kB | 90,1 kB |

Il riepilogo sembra mostrare un dimezzamento. In realtà affianca un peso grezzo a uno vicino al compresso. A parità di unità la tappa 7 spedisce quasi il doppio della 5. Il codice proprio della pagina è di 8,1 kB grezzi; il resto è React con il suo renderer e il runtime dell'App Router, che gestisce navigazione, prefetch e payload. È un costo fisso: su un'applicazione minuscola prevale, su una grande si diluisce, e i componenti che restano sul server cominciano a compensarlo.

Un numero senza unità e senza metodo può ribaltare una conclusione. Quando leggi "80 KB" chiedi sempre: compressi o no, quali file, misurati come.

## Una pagina statica è una cache

Conservare un risultato per riusarlo è la definizione di cache. SSG è una cache senza scadenza, svuotata a ogni pubblicazione. SSR è l'assenza di cache. In mezzo ci sono tutte le durate possibili.

ISR[^isr] aggiunge una durata. In Next.js, senza `output: 'export'`, basta una riga nella pagina:

```jsx title="esempio"
export const revalidate = 60;
```

Il significato va enunciato con cura. Non dice "rigenera ogni 60 secondi", come scrivono la pagina e il README della tappa. Dice "dopo 60 secondi considera la copia vecchia; alla prima richiesta successiva consegna ancora quella copia, e intanto preparane una nuova". Senza visite non succede nulla.

La strategia si chiama *stale-while-revalidate*: servire il valore stantio mentre lo si rivalida.

### Una scadenza, visita per visita

Pagina con `revalidate = 60`, generata all'istante 0 con contenuto A. Un dato cambia al secondo 20.

| Istante | Che cosa succede | Il visitatore riceve |
|---|---|---|
| 10 s | copia fresca | A |
| 30 s | copia fresca, dato già cambiato | A, vecchia di contenuto |
| 60-300 s | nessuna visita, nessuna rigenerazione | - |
| 300 s | copia scaduta, parte la rigenerazione | ancora A |
| 301 s | rigenerazione conclusa, contenuto B | - |
| 305 s | copia fresca | B |

La riga dei 300 secondi contiene la sorpresa: con una finestra di 60 secondi, un visitatore ha ricevuto una pagina vecchia di cinque minuti. `revalidate` non è un limite massimo all'età di ciò che si vede. È l'età dopo la quale una visita provoca un aggiornamento. Su pagine poco visitate la differenza è grande.

Lo stesso ciclo, osservato sulla copia della tappa con `revalidate = 5` e il server avviato con `next start`:

```text
subito      x-nextjs-cache: HIT     Built at 13:53:32
dopo 7 s    x-nextjs-cache: STALE   (la risposta è ancora quella vecchia)
richiesta successiva                Built at 13:53:40
dopo 8 s    x-nextjs-cache: HIT     Built at 13:53:40
```

L'intestazione è `Cache-Control: s-maxage=5, stale-while-revalidate`.

### Leggere Cache-Control

La stessa politica vale per qualunque cache HTTP condivisa, anche senza Next.js.

- `max-age=N`: la risposta è fresca per N secondi, per tutte le cache.
- `s-maxage=N`: come sopra, ma solo per le cache condivise come una CDN, dove prevale su `max-age`.
- `stale-while-revalidate=M`: per altri M secondi dopo la scadenza la si può servire mentre la si aggiorna.
- `no-cache`: si può conservare, ma va rivalidata prima di ogni uso. Il nome inganna.
- `no-store`: non si conserva.
- `private`: solo il browser può conservarla. È il minimo per contenuti legati a un utente, se non si usa `no-store`.

Con `s-maxage=60, stale-while-revalidate=30` una risposta di 59 secondi è fresca, di 75 è stantia ma servibile, di 95 è scaduta e il visitatore aspetta l'origine.

### Tre casi difficili

*Scadenza sotto carico.* Alla scadenza arrivano cento richieste insieme. Se ognuna avviasse una rigenerazione, l'origine riceverebbe cento lavori identici. Serve un solo caricamento in corso per chiave, condiviso.

*Rigenerazione fallita.* La copia vecchia deve restare. Un sito che mostra un dato di ieri è preferibile a uno che mostra un errore. Next.js si comporta così e riprova con una richiesta successiva: provocando un errore nella copia di prova, il server ha continuato a rispondere 200 con la pagina precedente, e tolto il guasto l'ha aggiornata.

*Invalidazione durante un caricamento.* Il dato cambia mentre si sta rigenerando con il valore precedente. Se il risultato venisse salvato come fresco, l'invalidazione andrebbe persa. Il laboratorio chiede di gestire questo caso.

## Invalidare su richiesta

La scadenza a tempo è adatta quando non si sa quando i dati cambiano. Se invece la modifica passa dal proprio sistema, si può dichiarare vecchia la copia in quel momento. In Next.js lo fanno `revalidatePath`, per un indirizzo, e `revalidateTag`, per tutti i dati marcati con un'etichetta. Si chiamano da una Server Action o da un Route Handler, mai durante il render.

La combinazione usuale è una durata lunga come rete di sicurezza e un'invalidazione mirata alla modifica. La documentazione consiglia un'ora piuttosto che un secondo.

Attenzione alle istanze multiple. La cache predefinita sta sul disco della singola istanza: con tre processi dietro un bilanciatore, un'invalidazione raggiunge solo quello che riceve la chiamata. Serve un archivio condiviso.

## Le cache di Next.js cambiano con la versione

La tappa usa Next.js 14.2.35. Gran parte della documentazione e degli esempi in rete riguarda versioni con valori predefiniti diversi, e lo stesso codice si comporta in modo diverso.

| Comportamento predefinito | 14 | 15 | 16 |
|---|---|---|---|
| `fetch` sul server senza opzioni | conservato | non conservato | non conservato |
| Route Handler `GET` | conservato se statico | non conservato | non conservato |
| Pagine già visitate nel router del browser | 30 s se dinamiche, 5 min se statiche | non riusate, salvo avanti/indietro | come 15; il prefetch è stato rivisto |
| `cookies()`, `headers()`, `params` | sincroni | asincroni, con compatibilità temporanea | solo asincroni |
| `revalidateTag` | un argomento | un argomento | richiede anche un profilo, per esempio `'max'` |

Il passaggio dalla 14 alla 15 è un cambio di filosofia. La 14 conservava tutto il possibile e chiedeva di disattivare; la 15 chiede di attivare, con `cache: 'force-cache'` o `next: { revalidate }`. C'è però una sfumatura: "non conservato" non significa "rotta dinamica". Se la pagina non usa nulla che dipenda dalla richiesta, viene comunque generata alla build, e la `fetch` si esegue in quel momento.

La 16 aggiunge un modello facoltativo, i *Cache Components*, attivato da `cacheComponents: true`. Si marca con la direttiva `'use cache'` ciò che si vuole conservare e si fissa la durata con `cacheLife`. I dati non conservati devono stare dentro un `<Suspense>`: la struttura esterna viene generata prima, il resto arriva alla richiesta. Il modulo 13 spiega il meccanismo che lo consente. I progetti creati oggi con le impostazioni consigliate lo hanno già attivo; quelli aggiornati conservano il modello precedente.

La conseguenza pratica: prima di ragionare su una cache guarda la versione in `package.json`, poi verifica con `next build` seguito da `next start`. In sviluppo le pagine vengono rese a ogni richiesta, quindi `next dev` non dice nulla sulla cache.

## Che cosa correggere nella tappa originale

- `page.jsx`, riga 94, e README, riga 43: ISR non rigenera "ogni 60 secondi in background". Rigenera alla prima visita dopo la scadenza.
- `page.jsx`, righe 91-96: il testo mostrato all'utente dice che basta aggiungere `revalidate`. Con `output: 'export'` non basta. Il commento a fondo file e il README lo spiegano correttamente, il testo a schermo no. La prova è istruttiva: con entrambi Next.js 14.2.35 completa la build senza alcun avviso e scrive gli stessi file statici. L'opzione viene ignorata in silenzio.
- `package.json`, riga 8: `npm start` non funziona con questa configurazione. Next.js risponde che `next start` è incompatibile con `output: export` e suggerisce `npx serve@latest out`.
- `layout.jsx`, riga 4: l'App Router è diventato stabile con Next.js 13.4, nel maggio 2023, non con la 14. Anche l'epoca indicata nel titolo, 2020-2022, corrisponde al vecchio Pages Router con `getStaticProps`, che la tappa non usa.
- README, riga 57: "solo Client Components" descrive il codice dell'applicazione, non ciò che si scarica. Mancano React e il runtime di Next.js, cioè la parte più grande.
- `next.config.js` usa `export default` in un progetto senza `"type": "module"`. Con Node 26 funziona, perché Node riconosce la sintassi e avvisa. Disattivando quel riconoscimento con `--no-experimental-detect-module`, la build si ferma con `Failed to load next.config.js`, e lo stesso può accadere con le versioni di Node che non lo hanno. Il nome portabile è `next.config.mjs`. La tappa 8 ha lo stesso difetto.

Next.js 14 inoltre non riceve più aggiornamenti: alla data di questo corso sono mantenute la 16 e, per le sole correzioni critiche e fino al 31 gennaio 2027, la 15. Per studiare va bene, per pubblicare no.

## Esperimento guidato

Lavora su una copia della tappa 7. In PowerShell imposta `$env:NEXT_TELEMETRY_DISABLED=1` se non vuoi inviare telemetria.

1. Esegui `npm ci` e `npm run build`. Leggi la tabella delle rotte: il simbolo `○` e la colonna First Load JS, che è un valore compresso e che Next.js 16 non mostra più.
2. Apri `out/index.html` e cerca `Built at`. L'ora sta nel file. Servi la cartella con `npx serve@latest out` e ricarica più volte: non cambia.
3. Aggiungi `export const revalidate = 5;` a `app/page.jsx` senza toccare la configurazione. Ricostruisci. Nessun errore, nessun effetto.
4. Togli `output: 'export'`, ricostruisci e avvia `npm start`. In un secondo terminale esegui più volte il comando riportato sotto, che estrae dalla risposta lo stato della cache e l'ora.
5. Aspetta sette secondi ed esegui il comando due volte. La prima risposta è `STALE` con l'ora vecchia, la seconda ha l'ora nuova. Hai visto la riga dei 300 secondi della tabella.
6. Aspetta un minuto senza richieste e ripeti. L'ora vecchia è quella dell'ultima rigenerazione: durante l'attesa il server non ha lavorato.
7. Fai lanciare un errore a `getBuildTimeData` quando esiste un file `guasto.txt`, letto con `existsSync`. Ricostruisci e avvia, poi crea il file. Dopo la scadenza la pagina continua ad apparire, e il terminale mostra l'errore.

```powershell
$r = "$(curl.exe -si http://localhost:3000/)"
[regex]::Matches($r, 'x-nextjs-cache: \w+|Built at: <!-- -->[^<]+').Value
```

## Errori frequenti

- Mettere in una pagina statica dati di un utente. Finiscono nella copia servita a tutti.
- Scrivere `revalidate = 60 * 10`. Il valore deve essere leggibile staticamente dalla build: `600`.
- Scegliere `revalidate = 1` per avere dati freschi. Si ottiene quasi il costo di SSR, e chi arriva per primo vede comunque una pagina vecchia.
- Mostrare un orario relativo come "due minuti fa" calcolato alla build. Va calcolato nel browser, dopo la hydration.
- Provare la cache con `next dev`.
- Dimenticare la CDN. Invalidare la copia del server non svuota quella intermedia, se la piattaforma non coordina le due.

- Dedurre dalla generazione statica che ogni cambio di pagina ricarichi il documento. Dove nasce l'HTML e come si naviga sono scelte indipendenti. In Next.js il componente `Link` aggiorna la pagina nel browser, conserva i layout condivisi e scarica in anticipo le rotte statiche; un semplice `<a>` verso la stessa rotta provoca invece un caricamento completo e azzera lo stato.

## Laboratorio

In `laboratori/12-cache-swr/` l'esercizio A è una cache stale-while-revalidate. L'orologio è una funzione passata dall'esterno, quindi le prove attraversano dieci minuti senza aspettare. Devi coprire i tre casi difficili: caricamento unico, errore che conserva la copia, invalidazione durante il caricamento. L'esercizio B, `valutaCacheControl`, legge l'intestazione e classifica una risposta in base alla sua età.

Parti dal percorso più corto, lettura assente e poi fresca. Aggiungi la scadenza, poi il caricamento condiviso.

```powershell
node --test laboratori/12-cache-swr/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/12-cache-swr/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

## Domande di verifica

1. Con `revalidate = 60`, quanto può essere vecchia la pagina ricevuta da un visitatore?

<details><summary>Risposta</summary>

Non c'è un limite. Se la visita precedente risale a ieri, il primo visitatore di oggi riceve la copia di ieri e provoca la rigenerazione. Per un tetto vero serve una scadenza rigida, dopo la quale si aspetta il valore nuovo.

</details>

2. Perché ISR richiede un server e SSG no?

<details><summary>Risposta</summary>

ISR deve eseguire il render dopo la pubblicazione, quando arriva una richiesta su una copia scaduta. Con l'esportazione statica restano solo file, e nessuno può eseguire il codice.

</details>

3. La stessa `fetch` senza opzioni, in una pagina che legge i cookie, passa da Next.js 14 a 15. Che cosa cambia?

<details><summary>Risposta</summary>

La lettura dei cookie rende la rotta dinamica. Nella 15 la richiesta parte a ogni visita. Nella 14 il risultato poteva restare nella Data Cache anche fra richieste e pubblicazioni, a seconda della posizione rispetto alla lettura dei cookie. Conviene dichiarare l'intenzione con `cache` o `next.revalidate`, così il comportamento non dipende dalla versione.

</details>

4. Una risposta con `Cache-Control: no-cache` può stare in una CDN?

<details><summary>Risposta</summary>

Sì. Può essere conservata, ma va rivalidata con l'origine prima di ogni riuso. Per vietare la conservazione si usa `no-store`; per limitarla al browser, `private`.

</details>

5. Perché la tappa 7 scarica più JavaScript della 5, pur avendo componenti che restano sul server?

<details><summary>Risposta</summary>

Il runtime dell'App Router pesa più del codice risparmiato. L'interfaccia è quasi tutta interattiva, quindi quasi tutta nel client, e i componenti server della pagina sono poca cosa.

</details>

## Limite e passo successivo

La generazione statica decide per la pagina intera: tutta pronta o tutta da calcolare. Nel modello della tappa, senza Cache Components, se una sola parte dipende dalla richiesta l'intera rotta diventa dinamica, e il primo byte aspetta il dato più lento. Il [modulo 13](13-rsc-streaming.md) scende al singolo componente, sia per decidere dove viene eseguito sia per decidere quando viene spedito.

[^ssg]: Static Site Generation, produzione dell'HTML durante la build.
[^cdn]: Content Delivery Network, rete di server che conservano copie dei file vicino ai visitatori.
[^isr]: Incremental Static Regeneration, rigenerazione di singole pagine statiche dopo la pubblicazione.

## Fonti

- [Next.js: Incremental Static Regeneration](https://nextjs.org/docs/app/guides/incremental-static-regeneration)
- [Next.js: Static Exports](https://nextjs.org/docs/app/guides/static-exports)
- [Next.js 14: Caching](https://nextjs.org/docs/14/app/building-your-application/caching)
- [Next.js: Upgrading to version 15](https://nextjs.org/docs/app/guides/upgrading/version-15)
- [Next.js: Upgrading to version 16](https://nextjs.org/docs/app/guides/upgrading/version-16)
- [Next.js: Caching con Cache Components](https://nextjs.org/docs/app/getting-started/caching)
- [Next.js: Linking and Navigating](https://nextjs.org/docs/app/getting-started/linking-and-navigating)
- [Next.js: Support Policy](https://nextjs.org/support-policy)
- [MDN: Cache-Control](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control)
