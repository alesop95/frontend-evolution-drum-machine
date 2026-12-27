---
titolo: "SPA, MPA e rotte"
parte: V Dal client al sistema
tappa: 10
durata: 120
prerequisiti: [1, 2, 8, 9, 10, 11, 13, 14, 15]
covers-paths:
  - step10_fullstack/src/rotte/rotte.ts
  - step10_fullstack/src/rotte/navigazione.tsx
  - step10_fullstack/src/ui/Pagina.tsx
  - step10_fullstack/src/ui/Titolo.tsx
  - step10_fullstack/server/server.ts
  - step10_fullstack/server/statici.ts
  - step10_fullstack/vite.config.ts
---

# 18. SPA, MPA e rotte

Chi decide che cosa mostra un indirizzo, il server o il programma già caricato nel browser? Finché la drum machine aveva una sola vista la domanda non esisteva. La tappa 10 salva i ritmi in una libreria, ognuno con il proprio indirizzo, e la risposta diventa un accordo fra due programmi: se uno dei due lo ignora, un collegamento che funziona con un clic smette di funzionare con F5.

## Che cosa saprai fare

- Descrivere che cosa il browser distrugge e che cosa conserva in una navigazione di documento e in una nel client.
- Scrivere un router minimo su History API e collegarlo a React con `useSyncExternalStore`.
- Spiegare perché una sotto-rotta ricaricata può dare 404 e configurare il ripiego senza nascondere gli errori veri.
- Ricostruire ciò che il browser smette di fare da solo: titolo, focus, scorrimento, stato HTTP.
- Decidere se un progetto ha bisogno di un framework partendo da ciò che le sue pagine devono fare.

## Il problema

Nella tappa 9 il brano vive in `localStorage` e l'indirizzo è sempre lo stesso. Non si può mandare un ritmo a qualcuno né aprirne due in due schede. Il pulsante Indietro esce dall'applicazione. Tutte queste capacità dipendono da un'unica cosa che manca: un URL[^url] che nomini il ritmo.

La tappa 10 ne definisce due, `/` per la bozza locale e `/ritmi/:id` per un ritmo salvato. Il modo più diretto per realizzarli sarebbe chiedere al server due documenti diversi. Ma un cambio di documento butta la cronologia di Annulla, chiude il contesto audio e riavvia React da zero. Vogliamo indirizzi veri senza pagare quel prezzo a ogni clic, e il resto del modulo elenca che cosa si paga al suo posto.

[^url]: Uniform Resource Locator, l'indirizzo di una risorsa.

## Due modi di cambiare pagina

In una *navigazione di documento* il browser chiede un nuovo HTML, abbandona la pagina corrente e ne costruisce un'altra. L'albero DOM, le variabili JavaScript, i timer e l'`AudioContext` della vecchia pagina non passano alla nuova. In cambio il browser svolge parecchio lavoro senza che nessuno glielo chieda: mostra un'attesa, aggiorna titolo e cronologia, riporta il focus all'inizio, ripristina lo scorrimento quando si torna indietro, riconosce un 404.

In una *navigazione nel client* il documento resta lo stesso. Uno script cambia l'indirizzo e aggiorna la parte di interfaccia che ne dipende. Memoria, cache dei dati e codice già scaricato restano dove sono. Tutto il lavoro elencato sopra torna però a carico del programma.

Un'applicazione che risponde a tutte le rotte con lo stesso documento si chiama SPA[^spa]; un sito che assegna un documento a ogni rotta si chiama MPA[^mpa]. Le due sigle parlano di navigazione. SSR, SSG e rendering nel client, visti nei moduli 11 e 12, dicono invece dove e quando nasce l'HTML. I due assi sono indipendenti e la confusione nasce quando si sovrappongono.

| | HTML iniziale vuoto | HTML iniziale già pieno |
|---|---|---|
| Navigazione di documento | Più pagine, ognuna avviata nel client | Sito classico, SSG con collegamenti ordinari |
| Navigazione nel client | Tappe 9 e 10 | Next.js con `next/link` |

[^spa]: Single-Page Application, applicazione a documento unico.
[^mpa]: Multi-Page Application, applicazione a più documenti.

Una precisazione sugli appunti di partenza: sostengono che un'applicazione Next con più pagine sia una MPA e che ogni cambio di pagina la ricarichi. La documentazione dice altro. Il componente `Link` esegue una transizione nel client, conserva i layout condivisi e sostituisce solo la pagina. Il server può lavorare a ogni passaggio, ma spedisce il payload dei componenti server visto nel modulo 13 e non un nuovo documento.

La differenza di velocità va raccontata con cautela. La navigazione nel client risparmia la ricostruzione della pagina, non la rete: se la nuova vista ha bisogno di dati, li aspetta. E il risparmio successivo si paga all'inizio, con tutto il codice necessario per partire.

## L'indirizzo come stato esterno

La *History API* permette a uno script di modificare la cronologia della scheda. `history.pushState(stato, '', url)` aggiunge una voce e cambia l'indirizzo visibile senza chiedere nulla alla rete; `replaceState` sostituisce la voce corrente. L'URL deve avere la stessa origine della pagina, altrimenti la chiamata lancia un'eccezione: senza questo limite qualunque sito potrebbe mostrare nella barra l'indirizzo di una banca. Il secondo argomento non ha più uso, si passa una stringa vuota.

L'evento `popstate` arriva quando l'utente percorre la cronologia con Indietro e Avanti. Non arriva quando è lo script a chiamare `pushState`. Gli appunti dicono che il router "intercetta l'evento" del cambio di percorso: vale per metà dei casi. Nell'altra metà non c'è alcun evento, ed è il router stesso a dover avvisare chi ascolta.

Il modulo 15 ha già incontrato una situazione così. Uno stato che vive fuori da React, che si può leggere in ogni momento e che avvisa quando cambia, si collega con `useSyncExternalStore`. Là era il motore audio, qui è la barra degli indirizzi.

```tsx title="step10_fullstack/src/rotte/navigazione.tsx"
export const usePercorso = (): string =>
  useSyncExternalStore(iscrivi, () => window.location.pathname);

export function naviga(percorso: string): void {
  if (percorso === window.location.pathname) return;
  navigato = true;
  window.history.pushState(null, '', percorso);
  for (const ascoltatore of ascoltatori) ascoltatore();
}
```

L'istantanea è una stringa, quindi il confronto con `Object.is` funziona senza accorgimenti. L'ultima riga di `naviga` è quella che si dimentica: senza, l'indirizzo cambia e l'interfaccia resta ferma, mentre Indietro sembra funzionare perché passa da `popstate`.

Il percorso diventa un dato utile attraverso una funzione pura, che si prova senza browser.

```ts title="step10_fullstack/src/rotte/rotte.ts"
export function analizza(percorso: string): Rotta {
  const parti = percorso.split('/').filter(Boolean);
  if (parti.length === 0) return { nome: 'bozza' };
  const [prima, id] = parti;
  if (prima === 'ritmi' && parti.length === 2 && id && UUID.test(id)) return { nome: 'ritmo', id };
  return { nome: 'assente' };
}
```

Il risultato è un'unione discriminata, come le azioni del riduttore nel modulo 14: `Pagina` la esamina con uno `switch`. In un componente però un caso dimenticato può passare inosservato: restituirebbe `undefined`, che per TypeScript e per React è un risultato valido, e la vista resterebbe vuota. `Pagina` dichiara perciò il tipo restituito, `ReactElement`: se manca un caso la build si ferma, come con il controllo `never` del riduttore. L'identificatore si controlla qui perché l'URL è un ingresso esterno, scritto da chiunque.

```tsx title="step10_fullstack/src/ui/Pagina.tsx"
    case 'ritmo':
      return <PaginaRitmo key={rotta.id} id={rotta.id} motore={motore} />;
```

La `key` risolve un problema tipico delle rotte con parametro. Passando da un ritmo all'altro il tipo di componente è lo stesso, nella stessa posizione, e per la riconciliazione del modulo 09 si tratta dello stesso componente con proprietà diverse. Senza `key` la storia di Annulla del primo ritmo potrebbe restare disponibile dentro il secondo.

## Un collegamento resta un collegamento

Si potrebbe navigare con un `<button>` e `naviga(...)`. Si perderebbero l'apertura in un'altra scheda, la copia dell'indirizzo, il tasto centrale, il ruolo annunciato dai lettori di schermo e la scoperta da parte di Google, che segue gli `<a>` con `href`. Il componente della tappa parte da un vero `<a>` e interviene soltanto nel caso che gli interessa.

```tsx title="step10_fullstack/src/rotte/navigazione.tsx"
  const suClic = (e: MouseEvent) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    naviga(verso);
  };
  return <a href={verso} onClick={suClic} aria-current={corrente ? 'page' : undefined}>{children}</a>;
```

Se lo script lascia passare il clic, il browser compie la navigazione di documento e l'utente arriva comunque. A patto che il server sappia rispondere.

Da gennaio 2026 la *Navigation API* è disponibile nelle versioni correnti dei principali browser. L'evento `navigate` copre in un punto solo i diversi modi di cambiare pagina, e `event.intercept()` gestisce anche focus e scorrimento. La tappa resta sulla History API perché mostra ogni pezzo del meccanismo e funziona anche nei browser meno recenti; per un progetto nuovo la scelta merita di essere rivalutata.

## Il ripiego del server

Apri un ritmo dalla libreria: il client ha chiamato `pushState`, il server non sa nulla della rotta. Ora premi F5. Il browser chiede davvero `GET /ritmi/3f2a...`, e nella cartella `dist` quel file non esiste. Un server di file risponde 404, correttamente dal suo punto di vista.

Il *ripiego* (in inglese *fallback*) consiste nel restituire `index.html` per gli indirizzi che appartengono al client. Il documento avvia l'applicazione, che legge `location.pathname` e sceglie la vista. La regola scritta di solito, "se il file non c'è, rispondi con `index.html`", contiene una trappola. Dopo un rilascio, una scheda aperta da ieri può chiedere `/assets/index-vecchio.js`, che non c'è più: ricevendo HTML con stato 200, il browser segnala un errore sul tipo MIME[^mime] di un modulo, lontano dalla causa. Lo stesso vale per una chiamata sbagliata all'API, che otterrebbe una pagina dove il programma attende JSON.

[^mime]: Multipurpose Internet Mail Extensions, qui il formato dichiarato in `Content-Type`.

```ts title="step10_fullstack/server/statici.ts"
    const estensione = extname(percorso);
    const file = resolve(base, `.${estensione ? percorso : '/index.html'}`);
```

La tappa separa prima l'API, poi distingue con l'estensione: un percorso che ne ha una è un file e può mancare, uno che non ne ha è una rotta. Funziona perché gli identificatori sono UUID[^uuid] e non contengono punti. Con una rotta come `/ritmi/v1.2` la stessa regola darebbe 404. Il laboratorio usa un criterio diverso, l'intestazione `Accept`, che nelle navigazioni contiene `text/html` e nelle richieste di moduli no.

[^uuid]: Universally Unique Identifier, identificatore di 128 bit scritto in esadecimale.

C'è un secondo dettaglio, più insidioso. La tappa 9 usava `base: './'`, cioè riferimenti relativi, per poter vivere in una sottocartella.

```ts title="step10_fullstack/vite.config.ts"
  // Percorsi assoluti: da /ritmi/abc un riferimento relativo cercherebbe /ritmi/assets/...
  base: '/',
```

Con il valore vecchio il ripiego risponde, l'HTML arriva e la pagina resta bianca. Ho fatto la build in entrambi i modi: con `'./'` il documento contiene `./assets/index-....js`, che letto da `/ritmi/abc` diventa `/ritmi/assets/index-....js`, e a quell'indirizzo il server della tappa risponde 404.

In sviluppo la mancanza del ripiego non si vede. Vite lavora con `appType: 'spa'`, che lo include, e lo stesso fa `vite preview`. L'errore compare nel primo ambiente con un server diverso, che di solito è la produzione.

Anche la cache segue la distinzione. I file sotto `/assets/` hanno nel nome un'impronta del contenuto e possono essere dichiarati `immutable`. `index.html` ha un nome fisso e contiene i nomi degli altri: `no-cache` impone di chiedere conferma prima di ogni riuso. Invertire le due regole significa lasciare gli utenti su una versione vecchia, senza un modo semplice per raggiungerli.

## Ciò che il browser non fa più

Dopo un clic che cambia vista, l'elemento cliccato può non esistere più. Il focus cade su `body`, un lettore di schermo non annuncia la vista nuova e chi usa la tastiera riparte dall'inizio senza saperlo. La tappa affida titolo e focus allo stesso componente, l'`h1` della vista.

```tsx title="step10_fullstack/src/ui/Titolo.tsx"
  useEffect(() => {
    document.title = `${children} - Drum machine`;
  }, [children]);

  useEffect(() => {
    if (haNavigato() && document.activeElement === document.body) titolo.current?.focus();
  }, []);
```

`tabIndex={-1}` rende l'`h1` raggiungibile da programma senza aggiungerlo al percorso di Tab. Le due condizioni evitano di rubare il focus: al primo caricamento lo gestisce il browser, e se l'utente è già in un campo ci resta. React 19 permette anche di scrivere `<title>` dentro un componente e lo sposta in `head`; ne va reso uno solo alla volta.

Lo scorrimento ha una regola propria. Tornando indietro il browser prova a ripristinare la posizione, ma `pushState` non riporta in cima. Nella tappa ci pensa di riflesso `focus()`, che porta l'elemento nella parte visibile; un'applicazione con pagine lunghe deve deciderlo in modo esplicito.

Resta lo stato HTTP. Il server della tappa risponde 200 a `/ritmi/` seguito da un identificatore inesistente, perché consegna il guscio senza interrogare il database, e solo dopo il client mostra "Ritmo inesistente". Google chiama *soft 404* una pagina di errore con stato 200, e consiglia di rimandare a un indirizzo che risponda davvero 404 oppure di aggiungere un `noindex` nella vista di errore.

## Codice per rotta, ricerca e framework

`import()` dice al bundler di creare un file separato, scaricato quando l'espressione viene eseguita. `React.lazy` ne fa un componente e `Suspense` mostra l'attesa.

```tsx title="esempio"
const Statistiche = lazy(() => import('./Statistiche.tsx')); // a livello di modulo, mai dentro un componente

<Suspense fallback={<p>Caricamento della pagina</p>}>
  <Statistiche />
</Suspense>
```

La tappa 10 non lo fa, e a ragione: bozza e ritmo salvato mostrano lo stesso editor, quindi non esiste codice importante che serva a una rotta sola. La build produce un unico file JavaScript di circa 361 kB, 111 con gzip, secondo il resoconto di Vite 8 su questa macchina. Una pagina di statistiche con una libreria di grafici sarebbe invece una buona candidata. Il pezzo può non arrivare, per rete assente o perché un rilascio lo ha rimosso, quindi serve un *Error Boundary*, un componente che intercetta gli errori di rendering dei suoi discendenti, che offra di ricaricare.

Sull'indicizzazione gli appunti dicono che i bot ricevono un file vuoto da riempire. È vero per l'HTML iniziale, ma Googlebot mette le pagine in una coda di rendering ed esegue il JavaScript in un Chromium. La stessa documentazione consiglia comunque HTML prodotto prima, perché giova alla velocità e perché non tutti i bot eseguono script. Gli appunti presentano poi la divisione automatica del codice come un vantaggio SEO[^seo] di Next: Next la applica da solo a ogni rotta, con Vite la si ottiene scrivendo `import()`.

[^seo]: Search Engine Optimization, le pratiche che rendono un sito trovabile e leggibile dai motori di ricerca.

La domanda utile riguarda quindi le pagine. Un catalogo pubblico, un blog o una documentazione hanno contenuto da leggere, da trovare e da condividere: conviene che l'HTML nasca pieno, e un framework lo fa senza cablaggio manuale. Un editor dietro un accesso, o una drum machine, ha poco da indicizzare e molto stato da conservare. Vite offre un supporto integrato al rendering sul server, al contrario di quanto riportano gli appunti, ma a un livello basso: rotte, dati e idratazione restano da comporre. Quando ti accorgi di riscrivere caricamento per rotta, layout annidati, precaricamento e rendering sul server, stai scrivendo un framework.

Usare Next come sola SPA è legittimo e una sua guida lo prevede: genera più ingressi HTML e divide il codice da solo. In cambio porta il runtime misurato nel modulo 12.

## Esperimento guidato

Dalla cartella `step10_fullstack`, dopo `npm install`:

```powershell title="esempio"
npm run build
npm run avvia
```

1. Apri `http://127.0.0.1:3009`, dai un nome alla bozza e salvala. L'indirizzo diventa `/ritmi/...`. Nel pannello Rete vedi le chiamate all'API e nessun documento nuovo.

2. Nella console esegui `window.segno = 1`, torna alla bozza con il collegamento e rileggi `window.segno`. Vale ancora 1: il documento è lo stesso. Premi Indietro, poi F5, e rileggilo: ora è `undefined`.

3. Dopo F5 controlla la prima riga del pannello Rete. Il documento richiesto è `/ritmi/...` e la risposta contiene il guscio con `<div id="radice">` vuoto. È il ripiego.

4. Confronta tre indirizzi dalla shell. Il primo dà 200 e HTML, il secondo 404 e testo, il terzo 404 e JSON: tre risposte diverse per tre cose che non esistono, e ogni chiamante riceve quella che sa leggere.

```powershell title="esempio"
curl.exe -i http://127.0.0.1:3009/ritmi/non-esiste
curl.exe -i http://127.0.0.1:3009/assets/non-esiste.js
curl.exe -i http://127.0.0.1:3009/api/ritmi/non-esiste
```

5. Dalla bozza esegui nella console `history.pushState(null, '', '/ritmi/inventato')`. L'indirizzo cambia e la vista no, perché nessuno ha avvisato React. Esegui `history.back()` e poi `history.forward()`: con `popstate` compare "Pagina inesistente".

6. Naviga con la sola tastiera: raggiungi un ritmo nella libreria, premi Invio ed esegui `document.activeElement`. È l'`h1` della nuova vista.

7. In una copia del progetto cambia `base` in `'./'`, ripeti la build e ricarica una sotto-rotta. La radice funziona, la sotto-rotta è bianca.

## Errori frequenti

Usare lo stesso ripiego per tutto, API comprese. Il client riceve HTML e fallisce con un errore di sintassi JSON che non nomina l'indirizzo sbagliato.

Tenere una copia della rotta in uno `useState`. Indirizzo e stato si separano al primo Indietro. L'indirizzo è la fonte, il resto si calcola.

Mettere tutto nello stato e niente nell'URL. Filtri, ordinamento e scheda aperta sono spesso parte di ciò che si vuole condividere. All'opposto, i dati personali non devono finire in un indirizzo, che resta nella cronologia e nei registri dei server.

Aggiungere una voce di cronologia a ogni tasto premuto in un campo di ricerca. Per gli stati intermedi c'è `replaceState`.

Dire "SPA" per intendere veloce, o contrapporre "SPA" a "SSR". Sono risposte a domande differenti.

## Laboratorio

La cartella è `laboratori/18-rotte-ripiego/`. Nel primo esercizio scrivi il confronto fra percorso e modelli con parametri: la difficoltà sta nella precedenza, perché `/ritmi/nuovo` deve battere `/ritmi/:id` in qualunque ordine siano dichiarate. Nel secondo decidi che cosa risponde il server, separando API, file, pezzi mancanti e rotte. Nel terzo stabilisci quali clic toccano al router.

Da `corso/`:

```powershell title="esempio"
node --test laboratori/18-rotte-ripiego/prova.test.mjs
```

Per eseguire la soluzione di riferimento:

```powershell title="esempio"
$env:SOLUZIONE=1; node --test laboratori/18-rotte-ripiego/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Un indizio: dividi il percorso prima di decodificarlo. `%2F` è una barra che appartiene al valore, e decodificando prima diventerebbe un separatore.

## Domande di verifica

1. Perché un collegamento a `/ritmi/:id` può funzionare con il clic e fallire con F5?

<details><summary>Risposta</summary>

Il clic viene gestito dal client con `pushState`, che non contatta il server. F5 produce una vera richiesta HTTP per quel percorso, e il server deve sapere che la rotta appartiene al client e rispondere con `index.html`.

</details>

2. Dopo `pushState` l'interfaccia non si aggiorna, ma con Indietro sì. Che cosa manca?

<details><summary>Risposta</summary>

L'avviso agli ascoltatori. `popstate` accompagna gli spostamenti nella cronologia, non le chiamate a `pushState`: chi naviga da programma deve notificare da sé.

</details>

3. Perché il ripiego non deve valere per un file mancante sotto `/assets/`?

<details><summary>Risposta</summary>

Il browser attende JavaScript o CSS. Un 200 con HTML sposta l'errore dal fatto vero, il file non c'è, a un messaggio sul tipo di contenuto. Inoltre, se la regola di cache dipende solo dal percorso, quella risposta sbagliata verrebbe conservata per un anno sotto il nome del file.

</details>

4. Un'applicazione Next con rendering sul server a ogni richiesta è una SPA o una MPA?

<details><summary>Risposta</summary>

La domanda mescola i due assi. Con `next/link` la navigazione avviene nel client e il documento resta lo stesso, anche se il server calcola i componenti. Con un `<a>` ordinario si carica un nuovo documento.

</details>

5. A che cosa serve `key={rotta.id}` se il componente riceve già `id` come proprietà?

<details><summary>Risposta</summary>

A dare un'identità diversa a ogni ritmo. Senza, React può riusare lo stesso componente con il suo stato: la cronologia di Annulla e il nome in corso di modifica passerebbero da un ritmo all'altro.

</details>

## Limite e passo successivo

Il router dice quale ritmo mostrare, non lo possiede. Fra l'indirizzo e la griglia c'è una richiesta che può tardare, fallire o arrivare fuori ordine, e il dato ricevuto comincia a invecchiare subito, perché un'altra scheda può modificarlo. Un router di poche righe inoltre non precarica, non annida layout e non avvisa di modifiche non salvate all'uscita: quando servono, conviene una libreria come React Router o TanStack Router.

Il [modulo 19](19-dati-remoti-cache.md) si occupa di quella richiesta e di ciò che succede dopo la risposta.

## Fonti

- [MDN, Working with the History API](https://developer.mozilla.org/en-US/docs/Web/API/History_API/Working_with_the_History_API)
- [MDN, History.pushState](https://developer.mozilla.org/en-US/docs/Web/API/History/pushState)
- [MDN, evento popstate](https://developer.mozilla.org/en-US/docs/Web/API/Window/popstate_event)
- [MDN, Navigation API](https://developer.mozilla.org/en-US/docs/Web/API/Navigation_API)
- [MDN, Cache-Control](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control)
- [React, useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)
- [React, lazy](https://react.dev/reference/react/lazy)
- [React, title](https://react.dev/reference/react-dom/components/title)
- [Vite, Shared Options: base e appType](https://vite.dev/config/shared-options)
- [Vite, Server-Side Rendering](https://vite.dev/guide/ssr)
- [Next.js, Linking and Navigating](https://nextjs.org/docs/app/getting-started/linking-and-navigating)
- [Next.js, Single-Page Applications](https://nextjs.org/docs/app/guides/single-page-applications)
- [Google Search Central, JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
- [W3C, Understanding 2.4.2 Page Titled](https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html)
