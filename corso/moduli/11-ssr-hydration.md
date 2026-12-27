---
titolo: Rendering sul server e hydration
parte: III React e rendering
tappa: 6
durata: 120
prerequisiti: [1, 8, 9, 10]
covers-paths:
  - step6_react_ssr/step6_react_ssr/index.html
  - step6_react_ssr/step6_react_ssr/package.json
  - step6_react_ssr/step6_react_ssr/server/dev-server.js
  - step6_react_ssr/step6_react_ssr/src/entry-server.jsx
  - step6_react_ssr/step6_react_ssr/src/entry-client.jsx
  - step6_react_ssr/step6_react_ssr/src/App.jsx
---

# 11. Rendering sul server e hydration

Se il render è una funzione pura, perché eseguirla solo nel browser? Il server può chiamarla per primo e spedire HTML già pieno; il browser la chiama di nuovo e prende in consegna quello che trova. Il patto regge a una condizione: le due esecuzioni devono dare lo stesso risultato. La tappa 6 è il caso ideale per studiarlo, perché così come è distribuita non parte, e una volta riparata viola il patto senza dichiararlo.

## Che cosa saprai fare

- Ricostruire la catena dalla richiesta HTTP alla pagina interattiva.
- Leggere TTFB, FCP e interattività su una linea del tempo, sapendo che cosa sposta ciascuno.
- Spiegare che cosa fa `hydrateRoot` e perché una discordanza può costare l'intero albero.
- Trasferire lo stato dal server al client senza aprire una falla XSS.
- Trovare le discordanze confrontando i due alberi.

## Il problema

La tappa 5 spedisce questo corpo:

```html title="step5_react_csr/step5_react_csr/index.html"
  <div id="root"></div>
  <script type="module" src="/src/main.jsx"></script>
```

Il browser riceve l'HTML, scopre lo script, lo scarica, lo esegue, e solo allora c'è qualcosa da vedere. Il pacchetto misurato è di 151,7 kB, 49,0 kB compressi con gzip. Su una rete lenta il tempo è dominato dallo scaricamento, su un telefono modesto dall'esecuzione.

Il problema riguarda l'ordine, prima della quantità: il contenuto dipende dal programma, anche quando il contenuto iniziale è sempre lo stesso e il server lo conosce già.

## Dalla richiesta alla pagina

Con il *rendering sul server*, o SSR[^ssr], React viene eseguito in Node per ogni richiesta. `renderToString` chiama i componenti, scende nell'albero e restituisce una stringa.

```jsx title="step6_react_ssr/step6_react_ssr/src/entry-server.jsx"
  const html = renderToString(<App ssrState={ssrState}/>);

  return { html, ssrState };
```

Sul server esiste solo il render. Non c'è un DOM, quindi non c'è commit; gli effetti non vengono eseguiti e i gestori di eventi non finiscono nell'HTML. `useState` restituisce il valore iniziale. Un accesso a `window` durante il render fallisce con `ReferenceError`, mentre lo stesso accesso dentro un effetto è innocuo.

Il testo viene sottoposto a *escaping*: un preset chiamato `<b>` esce come `&lt;b&gt;`. È la ragione per cui una pagina prodotta da componenti resta al riparo dalla maggior parte delle iniezioni, finché non si esce dal percorso di React. Fra poco ne usciremo.

### La linea del tempo

Tre istanti descrivono il caricamento.

- TTFB[^ttfb], quando arriva il primo byte della risposta. Con SSR comprende il tempo per ottenere i dati e per eseguire il render.
- FCP[^fcp], quando il browser disegna il primo contenuto: testo, immagine o canvas non vuoto.
- L'istante in cui la pagina risponde. Il materiale originale usa TTI[^tti], una metrica mai standardizzata. Oggi la reattività si misura sul campo con INP[^inp], che osserva le interazioni reali durante la visita.

| | CSR | SSR |
|---|---|---|
| TTFB | breve: file statico | più lungo: dati e render |
| FCP | dopo HTML, script ed esecuzione | dopo HTML e CSS |
| Interattività | circa insieme a FCP | dopo script e hydration |
| JavaScript | 49,0 kB gzip | 48,8 kB gzip |

La tabella del README definisce FCP "immediato". È più esatto dire che non dipende più dal JavaScript. Dipende dal server: se il database impiega due secondi, con `renderToString` il primo byte parte dopo due secondi, e la pagina CSR, che intanto poteva mostrare un indicatore di attesa, appare per prima. SSR sposta il lavoro, e conviene quando il server è più vicino ai dati e più veloce del dispositivo.

L'ultima riga dice che cosa SSR non fa: il pacchetto resta quello di prima. Lo confermano le misure, fatte sulla copia riparata.

Nella demo puoi cambiare la velocità della rete e del processore e osservare come si spostano gli istanti. È un modello didattico e non riporta misure.

<div data-demo="cascata"></div>

## Hydration

L'HTML del server si vede ma non reagisce. *Hydration* è il passaggio in cui React, nel browser, esegue di nuovo i componenti e associa il risultato ai nodi già presenti.

```jsx title="esempio"
hydrateRoot(document.getElementById('root'), <App ssrState={window.__SSR_STATE__} />);
```

Seguiamolo su un passo della barra.

1. React chiama `App` e ottiene un elemento `div` di classe `step g0`.
2. Invece di creare un nodo cerca nel DOM il prossimo candidato, e trova il `div` del server.
3. Il tipo coincide. React lo adotta: lo collega all'istanza, che da quel momento può gestire gli eventi.
4. Scende nei figli e ripete.
5. A fine percorso conferma ed esegue gli effetti, per la prima volta.

Il punto 1 è spesso trascurato. Hydration non significa "aggiungere i listener": tutti i componenti vengono eseguiti, e l'albero in memoria viene ricostruito per intero. Si risparmia la creazione dei nodi. Quanto ai listener, da React 17 la maggior parte sta sul contenitore radice e non sui singoli nodi.

### Quando gli alberi non coincidono

Una *discordanza* nasce se il primo render nel browser differisce da quello del server. Le cause più comuni:

- orologio, numeri casuali, fuso orario e lingua: `new Date().toLocaleTimeString()` dà risultati diversi;
- rami su `typeof window !== 'undefined'` nel corpo del componente;
- dati letti da `localStorage` nell'inizializzatore di uno stato;
- HTML non valido, che il browser corregge durante l'analisi, come un `div` dentro un `p`;
- dati cambiati fra il render del server e quello del client.

React non ripara i singoli punti. In React 18 e 19 un testo o un tipo diverso fa fallire l'hydration del confine `<Suspense>` più vicino, e quel tratto viene ricreato nel browser. Senza confini il tratto è l'intera radice: l'HTML del server viene buttato. Un attributo diverso è più insidioso: in sviluppo viene segnalato, ma non è garantito che venga corretto.

L'errore è recuperabile, quindi la pagina funziona e nessuno se ne accorge. Conviene passare `onRecoverableError` a `hydrateRoot` e registrare ciò che arriva.

Se una differenza è voluta ci sono due vie. Per un singolo testo, come un orario, c'è `suppressHydrationWarning`, che vale solo per quell'elemento e tace l'avviso senza correggere: resta il testo del server. Per un contenuto disponibile solo nel browser si rende prima la versione del server e la si cambia in un effetto: due render invece di uno, ma il primo coincide.

## Portare lo stato dall'altra parte

Il client ha bisogno dei dati usati dal server, altrimenti parte da valori diversi. La tecnica classica li scrive nella pagina:

```js title="step6_react_ssr/step6_react_ssr/server/dev-server.js"
          `<script>window.__SSR_STATE__ = ${JSON.stringify(ssrState)}</script>`
```

`JSON.stringify` produce JSON corretto, ma il primo a leggere quel testo è l'analizzatore HTML, che non sa nulla di JSON. Quando è dentro un elemento `script` cerca la sequenza `</script`, ovunque si trovi, anche in mezzo a una stringa.

Supponiamo che i preset siano salvati dagli utenti e che uno si chiami `</script><script>alert(1)</script>`. La pagina contiene allora:

```html title="esempio"
<script>window.__SSR_STATE__ = {"nome":"</script><script>alert(1)</script>"}</script>
```

Il primo `</script>` chiude l'elemento. Il JSON resta troncato e quello script fallisce per errore di sintassi. Subito dopo si apre un secondo elemento, ben formato, che viene eseguito: è una falla XSS[^xss] persistente, attiva per chiunque apra la pagina.

Il rimedio è scrivere i caratteri pericolosi come sequenze di escape, che nelle stringhe JSON hanno lo stesso significato:

```js title="esempio"
const serializza = (stato) =>
  JSON.stringify(stato).replace(
    /[<>&\u2028\u2029]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
```

`<` diventa `\u003c`: l'analizzatore HTML non vede tag, JavaScript ricostruisce il carattere. Usare l'escaping HTML sarebbe sbagliato, perché dentro `script` le entità come `&lt;` non vengono decodificate e il dato arriverebbe alterato. Ogni contesto ha la sua regola.

Nella tappa lo stato è fisso e la falla non è sfruttabile oggi. Lo diventa il giorno in cui un nome arriva da fuori, e quel giorno nessuno rileggerà questa riga.

C'è una seconda sottigliezza nello stesso punto. `String.replace` con una stringa come secondo argomento interpreta `$&`, `$'` e simili. Un testo che contiene per caso una di queste coppie esce alterato: `$$` diventa un solo dollaro, `$&` ripete il segnaposto. Con una funzione, `.replace(segnaposto, () => html)`, il contenuto viene copiato alla lettera.

Infine, ciò che si serializza è pubblico. Chiunque può leggerlo con "Visualizza sorgente", anche se nessun componente lo mostra.

## Che cosa correggere nella tappa originale

La tappa è stata eseguita su una copia, con le versioni del suo `package-lock.json` (Vite 5.4.21, React 18.3.1).

Il server non risponde. `npm run dev` stampa il suo messaggio, ma ogni richiesta riceve 500, e `npm run build` si ferma con `Unable to parse HTML; parse5 error code nested-comment`. La causa è il commento all'inizio di `index.html`, alle righe 7-18, che cita i segnaposto:

```html title="step6_react_ssr/step6_react_ssr/index.html"
    <!--ssr-outlet-->   → rimpiazzato con renderToString(<App/>)
    <!--ssr-state-->    → rimpiazzato con window.__SSR_STATE__={...}
```

I commenti HTML non si annidano: il primo `-->` chiude quello esterno. Anche se Vite lo tollerasse, `replace` sostituisce solo la prima occorrenza, cioè quella nel commento, e `#root` resterebbe vuoto. La correzione minima è scrivere `ssr-outlet` e `ssr-state` senza i delimitatori in quelle due righe. La trovi già applicata in `corso/tappe-riparate/step6_react_ssr`, una copia che si costruisce e parte sia in sviluppo sia in produzione. Il difetto di hydration vi è stato lasciato apposta, per studiarlo.

Nell'originale ci sono anche questi punti. La copia riparata risolve solo il primo.

- `package.json`, riga 11: `preview` avvia `server/prod-server.js`, che non esiste. La tappa ha solo il server di sviluppo.
- `entry-client.jsx`, righe 43-98: il client idrata `HydratedApp`, il server ha reso `App`. I due alberi differiscono nei testi del pannello e della riga di stato. Misurato: React 18.3.1 segnala tre errori recuperabili (425, 418, 423 in produzione), abbandona l'hydration e ricrea tutto. L'`h1` arrivato dal server non è più nel documento. Il pannello annuncia intanto che "nessun nodo è stato ricostruito".
- `entry-client.jsx`, riga 36: `ssrState` viene letto e mai usato. I valori coincidono solo perché sono scritti uguali in due file.
- `entry-server.jsx`, righe 10-11: l'HTML non contiene `data-reactid` né `data-react-checksum`. Appartenevano a versioni di React precedenti alla 16.
- `dev-server.js`, riga 65: serializzazione non sicura, come visto sopra.

La correzione di fondo è avere un solo `App`, importato da entrambi gli ingressi, che riceve `ssrState` e lo usa per inizializzare gli hook. Provata: nessun errore, e l'`h1` del server resta al suo posto. L'oscilloscopio non dà problemi, perché tocca il canvas solo in un effetto.

La copia riparata aggiunge il `prod-server.js` mancante. Il cuore è questo:

```js title="tappe-riparate/step6_react_ssr/server/prod-server.js"
app.get(['/', '/index.html'], (req, res) => {
  const { html, ssrState } = render(req.originalUrl);
  // Senza questa sostituzione una stringa "</script>" nello stato chiuderebbe il tag.
  const stato = JSON.stringify(ssrState).replaceAll('<', '\\u003c');
  // Le funzioni evitano che "$&" e simili nel testo vengano interpretati da replace.
  const pagina = template
    .replace('<!--ssr-outlet-->', () => html)
    .replace('<!--ssr-state-->', () => `<script>window.__SSR_STATE__ = ${stato}</script>`);
  res.type('html').send(pagina);
});

// Solo assets/: servire tutta la cartella lascerebbe raggiungibile il template, per esempio da /%69ndex.html.
app.use('/assets', express.static(path.join(CLIENT, 'assets')));
```

Conta anche che cosa si serve. Fra i file di `dist/client` c'è il template, `index.html`, con i segnaposto ancora dentro. La rotta risponde a entrambi gli indirizzi della pagina, ma da sola non basta: confronta l'indirizzo come è scritto, mentre `express.static` lo decodifica, e `/%69ndex.html` passerebbe. Perciò fra i file statici c'è solo `assets/`. Sostituire il solo `<` basta a non chiudere l'elemento; `serializza` della sezione precedente aggiunge gli altri caratteri per prudenza. In esercizio si imposta `NODE_ENV=production`, perché React scelga la sua versione senza controlli.

## Esperimento guidato

Lavora su una copia di `corso/tappe-riparate/step6_react_ssr`. Il primo passo, facoltativo, usa invece una copia dell'originale.

1. Esegui `npm install` e `npm run dev`, poi apri `http://localhost:3000`. Leggi l'errore e trova riga e colonna indicate in `index.html`, poi ferma il server: la porta è la stessa.
2. Nella copia riparata confronta le righe 12-13 di `index.html` con l'originale. Esegui `npm install` e `npm run dev`: la pagina appare.
3. Apri "Visualizza sorgente" e cerca `class="step`. I sedici passi sono nella risposta, non solo nel DOM.
4. Guarda la console: trovi l'avviso di hydration con il testo che non coincide. Nella pagina la riga di stato è passata da "in attesa di hydration" a "Click play to start".
5. Dimostra la sostituzione. Subito prima di `hydrateRoot` scrivi `const h1 = document.querySelector('h1')`, e due secondi dopo stampa `h1.isConnected`. Ottieni `false`.
6. Sposta il corpo di `HydratedApp` in `App.jsx`, falla ricevere `ssrState`, passalo a `useSequencer` e usalo negli inizializzatori. Fai importare lo stesso `App` ai due ingressi. Ripeti il passo 5: `true`, e la console è pulita.
7. In `entry-server.jsx` aggiungi a `ssrState` un campo `nota` con valore `</script><script>document.title='violato'</script>`. Ricarica e guarda il titolo della scheda. Poi ferma il server di sviluppo, esegui `npm run build` e `npm run preview`: con lo stesso dato il titolo resta intatto, e nel sorgente leggi `\u003c/script>`.
8. Torna allo sviluppo e in `dev-server.js` aggiungi `await new Promise(r => setTimeout(r, 2000))` prima di `render(url)`. Nel pannello Network osserva il TTFB: nulla compare finché il server non ha finito.

## Errori frequenti

- Zittire una discordanza con `suppressHydrationWarning` sul contenitore. Agisce a un solo livello e nasconde il difetto senza risolverlo.
- Usare `createRoot` su una pagina resa dal server. React svuota il contenitore e ricomincia.
- Leggere `localStorage` in un inizializzatore di stato. Sul server fallisce, o produce un valore diverso.
- Conservare dati di un utente in una variabile di modulo sul server. Il processo serve tutti: la richiesta di uno può vedere i dati dell'altro.
- Controllare l'HTML nel pannello Elements, che mostra il DOM dopo l'hydration. Per la risposta del server si guarda il sorgente o il pannello Network.

- Sostenere che senza SSR un motore di ricerca veda una pagina vuota. Google esegue il JavaScript in un secondo passaggio, dopo una coda che può durare secondi o più. L'HTML già pieno resta consigliato, perché toglie quell'attesa e perché non tutti i programmi che leggono il web eseguono script. In entrambi i casi servono collegamenti `<a href>` veri e uno stato 404 per le pagine che non esistono: una SPA che risponde sempre 200 li nasconde.

## Laboratorio

In `laboratori/11-render-to-string/` l'esercizio A ricostruisce il percorso del server: escaping, attributi, componenti, serializzazione dello stato e composizione della pagina. `componi` deve rifiutare un modello con un segnaposto ripetuto, e una delle prove riproduce il modello della tappa. L'esercizio B confronta l'albero del server con quello del client e restituisce le discordanze con il loro percorso.

Rispetto a React mancano, fra l'altro, i commenti `<!-- -->` che separano due testi adiacenti: servono a far ritrovare al client i due nodi di testo distinti.

```powershell
node --test laboratori/11-render-to-string/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/11-render-to-string/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

## Domande di verifica

1. SSR riduce il JavaScript da scaricare?

<details><summary>Risposta</summary>

No. Il browser deve eseguire gli stessi componenti per idratare, quindi scarica lo stesso codice: 48,8 kB gzip contro 49,0. Cambia il momento in cui il contenuto è visibile.

</details>

2. Perché `useEffect` è un posto sicuro per `window` e il corpo del componente no?

<details><summary>Risposta</summary>

Gli effetti seguono il commit, che sul server non esiste, quindi lì non vengono mai eseguiti. Il corpo è il render, e gira in entrambi gli ambienti.

</details>

3. Una pagina ha una discordanza nel piè di pagina e nessun `<Suspense>`. Quanto HTML del server va perso?

<details><summary>Risposta</summary>

Tutto quello della radice, se la discordanza è di testo o di struttura. React torna al confine più vicino; senza confini il più vicino è la radice stessa.

</details>

4. Perché `&lt;` non è l'escaping giusto per il JSON dentro `script`?

<details><summary>Risposta</summary>

In quel contesto l'analizzatore HTML non decodifica le entità. JavaScript riceverebbe la stringa letterale `&lt;`, cioè un dato diverso. La sequenza `\u003c` è invisibile all'HTML ed è decodificata da JavaScript.

</details>

5. Con un database lento, in che cosa SSR con `renderToString` può essere peggiore del CSR?

<details><summary>Risposta</summary>

Niente parte finché i dati non ci sono e la stringa non è completa. Il CSR può mostrare subito una struttura con un'attesa e caricare i dati dopo. Lo streaming del modulo 13 toglie questo vincolo.

</details>

## Limite e passo successivo

Ogni visita esegue da capo lo stesso render e ottiene lo stesso HTML, perché il pattern iniziale non dipende da chi guarda. Il lavoro ripetuto si può fare una volta sola. Il [modulo 12](12-ssg-isr.md) sposta il render al momento della build e affronta la domanda che ne segue: quando il risultato conservato è diventato vecchio.

[^ssr]: Server-Side Rendering, produzione dell'HTML sul server a ogni richiesta. Il suo opposto è CSR, Client-Side Rendering.
[^ttfb]: Time To First Byte, tempo fino al primo byte della risposta.
[^fcp]: First Contentful Paint, primo disegno di un contenuto.
[^tti]: Time To Interactive, tempo fino a una pagina stabilmente interattiva.
[^inp]: Interaction to Next Paint, ritardo fra un'interazione e il fotogramma che ne mostra l'effetto.
[^xss]: Cross-Site Scripting, esecuzione nella pagina di codice fornito da un estraneo.

## Fonti

- [React: hydrateRoot](https://react.dev/reference/react-dom/client/hydrateRoot)
- [React: renderToString](https://react.dev/reference/react-dom/server/renderToString)
- [Vite: Server-Side Rendering](https://vite.dev/guide/ssr)
- [MDN: String.prototype.replace](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace)
- [MDN: Cross-site scripting](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XSS)
- [MDN: Time to First Byte](https://developer.mozilla.org/en-US/docs/Glossary/Time_to_first_byte)
- [MDN: First contentful paint](https://developer.mozilla.org/en-US/docs/Glossary/First_contentful_paint)
- [MDN: Time to interactive](https://developer.mozilla.org/en-US/docs/Glossary/Time_to_interactive)
- [Google Search Central: JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
- [HTML Standard: Restrictions for contents of script elements](https://html.spec.whatwg.org/multipage/scripting.html#restrictions-for-contents-of-script-elements)
