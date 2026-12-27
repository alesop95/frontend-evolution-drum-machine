---
titolo: La piattaforma nativa
parte: VI Le tappe ponte
tappa: Ponte E, dopo la 10
durata: 130
prerequisiti: [2, 4, 5, 8, 15, 16]
covers-paths:
  - corso/tappe-ponte/e-piattaforma/index.html
  - corso/tappe-ponte/e-piattaforma/aggiunte.css
  - corso/tappe-ponte/e-piattaforma/sw.js
  - corso/tappe-ponte/e-piattaforma/js/avvio.js
  - corso/tappe-ponte/e-piattaforma/js/elemento.js
  - corso/tappe-ponte/e-piattaforma/js/stato.js
  - corso/tappe-ponte/e-piattaforma/js/motore.js
  - corso/tappe-ponte/e-piattaforma/js/pianificatore.js
  - step0_vanilla/step0_vanilla/script.js
---

# 27. La piattaforma nativa

Se la drum machine della tappa 0 si riscrivesse oggi, di nuovo senza librerie e senza build, che cosa cambierebbe? Questo modulo chiude il cerchio: usa ciò che il browser ha imparato nel frattempo, misura quanto delle tappe intermedie è diventato superfluo e dice con precisione che cosa invece manca ancora.

## Che cosa saprai fare

- Dire quali problemi delle tappe 1-10 oggi risolve il browser e quali no.
- Scrivere un elemento personalizzato che si collega e si scollega senza lasciare ascoltatori.
- Leggere una cascata di moduli nel pannello di rete e accorciarla con `modulepreload`.
- Spiegare perché un service worker può servire codice vecchio, e impedirlo.
- Scegliere fra questa strada e la tappa 9 o 10 con criteri verificabili.

## Il problema

La tappa 0 si apre con un doppio clic e si legge in un pomeriggio. Il prezzo erano lo stato globale, il disegno affidato alla memoria di chi scrive, i tasti irraggiungibili da tastiera e un ritmo che trema con la pagina. Le tappe seguenti hanno tolto quei difetti uno alla volta, aggiungendo ogni volta uno strumento: un caricatore, un bundler, un traduttore, una libreria.

Ogni strumento va installato, configurato, aggiornato, e chi riapre il progetto dopo tre anni deve prima farlo ripartire. Se il browser ha assorbito il problema che risolveva, quel costo non compra più niente. La domanda va rifatta voce per voce.

## Che cosa il browser ha assorbito

La colonna di destra riporta lo stato *Baseline*[^baseline], controllato il 24 dicembre 2026 su webstatus.dev e, dove manca una voce dedicata, sui dati di compatibilità di MDN.

[^baseline]: Classificazione curata dal gruppo WebDX del W3C. Una funzione è "Newly available" quando funziona in Chrome, Edge, Firefox e Safari, "Widely available" trenta mesi dopo.

| Bisogno | Chi lo copriva | Oggi | Da quando in tutti i browser di riferimento |
|---|---|---|---|
| Trovare elementi | jQuery, modulo 23 | `querySelector`, `closest` | Già nella tappa 0 |
| Dividere il codice in file | RequireJS, Browserify, Webpack | Moduli ES | Maggio 2018 |
| Nomi al posto dei percorsi | Configurazione del caricatore o del bundler | Import map | Marzo 2023 |
| Stato privato | Closure, modulo 05 | Campi `#` | Luglio 2021 |
| Oggetti che annunciano | `Backbone.Events`, modulo 24 | `EventTarget` costruibile | Settembre 2020 |
| Togliere gli ascoltatori in blocco | `off` con spazio dei nomi, `stopListening` | Opzione `signal` | Settembre 2021 |
| Componente con un ciclo di vita | Viste e componenti | Elementi personalizzati | Gennaio 2020 |
| Ordine fra fogli di stile | Convenzioni sulla specificità | `@layer` | Marzo 2022 |
| Regole annidate | Preprocessori | Nesting CSS | Dicembre 2023 |
| Uso senza rete | Nessuna tappa | Service worker | Aprile 2018 |

Sono tutte Widely available. Fa eccezione il manifest, che permette di installare la pagina come applicazione: Firefox per computer non lo usa e lo stato è "Limited availability". Qui non è un problema, perché dove manca la pagina funziona lo stesso.

Il modello mostra tre righe della tabella insieme.

```js title="corso/tappe-ponte/e-piattaforma/js/stato.js"
export class StatoMacchina extends EventTarget {
  #passi = Array.from({ length: PASSI }, (_, i) => MOTIVO.includes(i));
  // ...
  get passi() { return [...this.#passi]; }
  // ...
  inverti(i) {
    if (!(i in this.#passi)) throw new RangeError(`passo inesistente: ${i}`);
    this.#passi[i] = !this.#passi[i];
    this.#annuncia();
    return this.#passi[i];
  }
```

`#passi` è rifiutato dalla sintassi fuori dalla classe: scrivere `stato.#passi` altrove è un errore prima dell'esecuzione. La copia nel lettore resta necessaria per la ragione del modulo 05, il campo è privato ma l'array a cui punta no. L'annuncio parte dopo la modifica, e `dispatchEvent` è sincrono: chi ascolta trova lo stato già coerente.

Il nome `#macchina/stato.js`, che si incontra negli `import`, non è un campo privato: è una chiave dell'import map. `index.html` la traduce per il browser e il campo `imports` di `package.json` ripete la stessa regola per Node e per TypeScript. Così le prove girano senza browser.

## Un elemento e il suo ciclo di vita

Un *elemento personalizzato* è una classe che estende `HTMLElement` registrata con un nome che contiene un trattino. Quando il parser incontra `<drum-machine>` prima della registrazione crea un elemento generico; `customElements.define` lo *promuove*, cioè esegue il costruttore su quel nodo già esistente. Poi il browser chiama i metodi del ciclo di vita: `connectedCallback` a ogni ingresso nel documento, `disconnectedCallback` a ogni uscita, `attributeChangedCallback` per gli attributi osservati, `adoptedCallback` se il nodo cambia documento.

"A ogni" è la parola che conta. Spostare il nodo con `append` è un'uscita seguita da un ingresso, quindi tutto ciò che si accende in una funzione va spento nell'altra. Togliere otto ascoltatori con `removeEventListener` richiede otto riferimenti alle stesse funzioni; un `AbortSignal` ne richiede uno.

```js title="corso/tappe-ponte/e-piattaforma/js/elemento.js"
    this.#collegamento = new AbortController();
    const { signal } = this.#collegamento;
    const motore = new MotoreAudio(this.#stato, signal);

    this.#stato.addEventListener('cambio', () => this.#aggiorna(), { signal });
// ...
  disconnectedCallback() {
    this.#collegamento.abort();
  }
```

Lo stesso segnale ferma il motore, chiude il contesto audio e interrompe l'oscilloscopio, che lo ricevono come argomento. Il controllore è nuovo a ogni collegamento perché un segnale scattato non torna indietro: `addEventListener` con un segnale già interrotto non registra nulla, e l'elemento rimesso in pagina sarebbe muto senza errori. L'ho verificato nel browser contando gli ascoltatori registrati con un segnale: otto da collegato, zero dopo `remove()`, di nuovo otto dopo venti spostamenti.

Resta da decidere dove vive il contenuto. Lo *shadow DOM* è un albero separato: i selettori della pagina non vi entrano e gli `id` non si scontrano con quelli fuori. È la scelta giusta per un componente distribuito a sconosciuti. Qui impedirebbe a `style.css` di raggiungere tasti e manopole, cioè romperebbe il vincolo del corso, e l'elemento ha un solo utilizzatore. Il ponte usa quindi il *light DOM*: la struttura fissa è scritta in `index.html`, si vede prima che arrivi il codice, e l'elemento le dà vita. Il costo è dichiarato nella classe: gli identificatori sono globali, quindi una macchina per documento.

I tasti sono veri `<button>`, che portano focus, Invio e Spazio senza una riga di codice; `aria-pressed` comunica lo stato. Portano però anche l'aspetto del sistema operativo, e lo si annulla in `aggiunte.css` dentro un livello. Le regole in un `@layer` vincono sullo stile predefinito del browser ma perdono contro qualunque regola fuori dai livelli: `style.css` riprende il comando senza gare di specificità.

## Il grafo senza bundler

Un bundler legge gli `import` prima della pubblicazione. Senza, li scopre il browser, un livello alla volta: scarica `avvio.js`, lo legge, trova `elemento.js`, lo scarica, trova `motore.js`, e solo allora sa di `sintesi.js`. È la cascata della tappa 2, tornata con una sintassi migliore.

Ho misurato il tempo fra la prima richiesta di un modulo e la fine dell'ultima, con la pagina servita in locale, Chromium senza finestra e 100 ms di latenza simulata per richiesta, sei caricamenti per caso senza service worker. Senza precaricamento le richieste partono in quattro ondate, a circa 0, 135, 250 e 360 ms, e la mediana è 478 ms. Con sette righe come questa partono insieme e la mediana è 243 ms.

```html title="corso/tappe-ponte/e-piattaforma/index.html"
<link rel="modulepreload" href="js/avvio.js">
<link rel="modulepreload" href="js/elemento.js">
```

`modulepreload` scarica il modulo, lo analizza e lo deposita nella mappa dei moduli del documento, pronto per l'esecuzione. Il costo è un elenco scritto a mano, che nessuno aggiorna al posto tuo: `prova.test.mjs` lo confronta con la cartella `js/` e fallisce se manca un file.

Il codice inviato pesa 22,1 kB, 8,6 kB con gzip al livello 9 file per file, commenti compresi e senza minificazione. La tappa 9 ne invia 231,5 e 72,5, quasi tutti di React, ma fa anche altro, come tracce indipendenti e annullamento: il confronto dice il costo d'ingresso, non quale sia scritta meglio.

## Il service worker e il codice vecchio

Un *service worker* è uno script che il browser tiene fuori dalla pagina e interpella a ogni richiesta. Si installa, e qui scarica tutti i file in una cache; attende; si attiva; da allora risponde al posto della rete. Funziona solo su HTTPS o su `localhost`. La pagina che lo registra per la prima volta non ne è controllata: lo sarà dalla visita successiva.

L'attesa è il punto delicato. Quando il browser trova un `sw.js` diverso, anche di un solo byte, installa la versione nuova accanto alla vecchia, ma non la attiva finché una pagina usa la precedente. Ricaricare non basta. Si può forzare con `skipWaiting`, al prezzo di una pagina nata con i file vecchi che riceve quelli nuovi a metà vita. Il ponte non lo fa.

Il rischio peggiore è un altro. Se modifichi `js/elemento.js` e non `sw.js`, per il browser non è successo niente: gli utenti restano sul codice vecchio, senza errori e senza scadenza. L'ho riprodotto, ed è il quarto passo dell'esperimento. Per questo la versione non è un numero da ricordare ma l'impronta del contenuto.

```js title="corso/tappe-ponte/e-piattaforma/sw.js"
const CACHE = PREFISSO + VERSIONE;
// ...
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(richieste)));
```

La prova ricalcola l'impronta e, se non corrisponde, stampa il valore da scrivere. `addAll` è tutto o niente: se un file manca l'installazione fallisce e resta in servizio la versione di prima.

## Lo stesso gesto, all'inizio e alla fine

Un clic accende un passo. Nella tappa 0:

```js title="step0_vanilla/step0_vanilla/script.js"
  var idx = Number(event.currentTarget.getAttribute('step-number'));

  // Modify model
  selectedSteps[idx] = !selectedSteps[idx];

  // Preview sound on click
  if (selectedSteps[idx]) {
    triggerSound(idx);
  }
// ...
  render();
```

Nel ponte:

```js title="corso/tappe-ponte/e-piattaforma/js/elemento.js"
    this.#trova('#bar', HTMLElement).addEventListener('click', (evento) => {
      const indice = this.#passi.findIndex((p) => p === trovaAntenato(evento, '.step'));
      if (indice < 0) return;
      motore.risveglia();
      if (this.#stato.inverti(indice)) motore.prova(indice);
    }, { signal });
```

| Riga della tappa 0 | Nel ponte | Che cosa è cambiato |
|---|---|---|
| Sedici `onclick`, uno per tasto | Un ascoltatore sulla barra | Si toglie con il segnale; il tasto risponde anche a Invio e Spazio |
| L'indice riletto da un attributo | La posizione fra gli elementi creati | Il DOM non fa più da archivio |
| `selectedSteps[idx] = ...` | `inverti(indice)` | Un solo punto può scrivere, e rifiuta un indice inesistente |
| `triggerSound(idx)` | `motore.prova(indice)` | Il suono riceve l'istante invece di leggerlo da sé |
| `render()` da ricordare | Assente | Lo stato annuncia, la vista ascolta |

Prima il modello, poi la vista: l'idea della tappa 0 era giusta e non è mai cambiata. Le mancava un confine.

Una differenza non si vede nel gesto ma si sente. `setInterval` qui sveglia soltanto il pianificatore, che ogni 25 ms consegna all'orologio audio i colpi dei successivi 120. Quando il tempo cambia si scala l'attesa rimasta, `tempo = fino + (tempo - fino) * (vecchio / nuovo)`: a metà passo si resta a metà passo, e poiché il risultato cade sempre dopo `fino` nessun colpo si ripete.

## Che cosa la piattaforma non dà

L'aggiornamento dichiarativo. `#aggiorna()` in `elemento.js` elenca ogni classe, attributo e testo che dipende dallo stato, come `render()` nella tappa 0. Con sedici tasti fissi si controlla a occhio. Con liste che crescono, si riordinano e contengono campi con il focus, si finirebbe per riscrivere un riconciliatore, cioè il laboratorio 09, in versione peggiore.

Lo stato condiviso. `EventTarget` avvisa che qualcosa è cambiato, non che cosa interessa a chi. Valori derivati, iscrizioni mirate, annullamento, dati remoti con scadenza sono le tappe 9 e 10, e il browser non ne ha un equivalente.

I tipi. Il codice ha `// @ts-check` e annotazioni JSDoc: `tsc` 7 lo verifica in modalità `strict` senza produrre file, e un metodo scritto male viene segnalato. Ma nessuno è obbligato a eseguirlo, perché non c'è una build che si fermi.

Ne segue un criterio. La strada nativa basta quando la struttura della pagina è quasi fissa, le parti che dipendono dallo stato si contano in una funzione leggibile, il grafo ha pochi livelli, e il valore maggiore è che il progetto si riapra fra anni senza installare nulla: uno strumento, un componente da inserire in pagine altrui, una pagina di contenuti con qualche comando. Conviene la tappa 9 quando compaiono liste dinamiche, più viste sullo stesso dato o più persone sullo stesso codice. Conviene la 10 quando il dato appartiene a più utenti, perché allora il problema è nel server e nei conflitti.

Un'ultima voce non riguarda il browser, ed è una lettura dell'autore. Nel 2026 molte di queste righe può scriverle un assistente di programmazione, e questo ponte è stato scritto così. Cambia chi batte il codice. Restano a chi firma tre cose: scegliere il confine, cioè che cosa deve sapere il motore e che cosa no; decidere quali prove distinguono una soluzione giusta da una plausibile; rispondere dell'esito. Un caso di questo stesso ponte: con tutte le prove verdi, il riquadro che appare aprendo la pagina da `file://` aveva perso i margini. Nessuna prova guardava lì, e lo ha mostrato un'immagine.

## Esperimento guidato

Lavora su una copia di `corso/tappe-ponte/e-piattaforma`, avviata con `node servi.mjs`. Se la porta è occupata, `$env:PORTA=5316` ne sceglie un'altra.

1. Apri `index.html` con un doppio clic. Compare un avviso: lo mostra uno script classico, l'unico che da `file://` viene eseguito. La console riporta il rifiuto del modulo.

2. Apri `http://localhost:5315` e nella console scrivi `const m = document.querySelector('drum-machine')`. Poi `m.stato.inverti(1)`: il tasto si accende, perché la vista ascolta lo stato e non il clic. `m.stato.passi[1] = false` non fa nulla, hai modificato una copia.

3. Premi PLAY ed esegui `m.remove()`. Il suono cessa. Esegui `m.stato.inverti(3)` e poi `document.querySelector('main').append(m)`: la macchina torna ferma, con il quarto tasto già acceso, perché `connectedCallback` ridisegna. Ora in `disconnectedCallback` commenta `abort()` e ripeti, dopo aver spuntato "Bypass for network" nel pannello Application: il suono continua da un elemento che non c'è più.

4. Togli la spunta, ripristina `abort()`, ricarica due volte. In `js/elemento.js` cambia `'KICK'` in `'CASSA'` e ricarica: leggi ancora KICK. Esegui `node --test`, copia in `sw.js` la versione che la prova stampa, ricarica: ancora KICK, ma nel pannello Application una seconda versione è in attesa. Chiudi la scheda e riaprila: CASSA.

5. Con "Bypass for network" attivo e la rete rallentata, confronta la cascata nel pannello Network con e senza le righe `modulepreload`. Conta le ondate: sono i livelli del grafo.

6. Ferma il server, togli "Bypass for network" e ricarica. La macchina funziona.

## Errori frequenti

Mettere tutto in un livello. Una regola in `@layer` perde contro quelle fuori, anche contro `* { margin: 0; padding: 0 }`. È il guasto del riquadro raccontato sopra: le sue regole stavano nel livello `nativo`, e ora stanno fuori.

Leggere i figli nel costruttore. Con `document.createElement` non esistono ancora, e neppure gli attributi. Il posto è `connectedCallback`, e anche lì i figli ci sono solo se il parser li ha già letti: vale per un modulo, che si esegue a documento analizzato, non per uno script classico nella testata.

Dimenticare che un ascoltatore su `document` o `window` tiene in vita l'elemento. Quelli sui figli spariscono con loro; gli altri no, e trattengono tutto ciò che la funzione cattura. Qui le manopole usano `setPointerCapture` e non ne hanno bisogno.

Estendere un bottone con `is="..."`. Gli elementi nativi personalizzati non sono disponibili in Safari e WebKit vi si oppone: si scrive un elemento autonomo che contiene un `<button>`.

## Laboratorio

La cartella è `laboratori/27-elemento-e-orologio/`. Scrivi uno stato che estende `EventTarget` con campi privati, una vista che si collega e si scollega quante volte si vuole, e il pianificatore puro, senza salti né doppioni mentre il tempo cambia di continuo. Funziona tutto in Node, che ha gli stessi `EventTarget` e `AbortController`.

```powershell title="esempio"
node --test laboratori/27-elemento-e-orologio/prova.test.mjs
```

```powershell title="esempio"
$env:SOLUZIONE=1; node --test laboratori/27-elemento-e-orologio/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Un indizio per il terzo: se al cambio di tempo riparti da "adesso più un passo nuovo", chi trascina il cursore senza fermarsi non sente più nulla.

## Domande di verifica

1. Perché `connectedCallback` crea ogni volta un nuovo `AbortController`?

<details><summary>Risposta</summary>

Un segnale interrotto resta interrotto, e `addEventListener` che lo riceve non registra nulla. Riusando il controllore, l'elemento tolto e rimesso in pagina si disegnerebbe ma non risponderebbe a nessun comando, senza errori.

</details>

2. In quale caso lo shadow DOM sarebbe la scelta migliore per questa macchina?

<details><summary>Risposta</summary>

Se dovesse stare in pagine altrui, o più volte nella stessa pagina. Il confine impedirebbe agli stili esterni di rovinarla e permetterebbe identificatori ripetuti. In cambio `style.css` andrebbe caricato dentro l'albero ombra.

</details>

3. `modulepreload` riduce i byte trasferiti?

<details><summary>Risposta</summary>

No. Le richieste sono le stesse e i file pure. Cambia l'istante in cui partono: insieme, invece che a ondate. Il risparmio è circa una latenza per ogni livello del grafo oltre il primo.

</details>

4. Hai pubblicato una correzione urgente cambiando solo `js/motore.js`. Che cosa vede chi usa già la macchina?

<details><summary>Risposta</summary>

La versione vecchia, a tempo indeterminato: il service worker risponde dalla cache e il browser non ha motivo di installarne uno nuovo, perché `sw.js` è identico. Con la versione aggiornata la correzione arriva dopo la chiusura delle pagine aperte.

</details>

5. Quale segnale ti direbbe che è ora di passare da questo ponte alla tappa 9?

<details><summary>Risposta</summary>

Che la funzione di aggiornamento della vista non si controlla più a occhio: elementi che nascono e spariscono, righe dimenticate, più viste sullo stesso dato.

</details>

## Limite e passo successivo

La macchina è di nuovo una cartella di file che il browser esegue così come sono, con in più un confine attorno allo stato, un ritmo saldo, la tastiera e l'uso senza rete. Il limite resta la vista scritta a mano.

Non c'è un modulo seguente. Il [progetto finale](22-progetto-finale.md) chiede di scegliere e motivare: ora fra le risposte possibili c'è anche "nessuna libreria", purché tu sappia dire quando smetterà di essere vera.

## Fonti

- [MDN, Using custom elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements)
- [MDN, EventTarget.addEventListener](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener)
- [MDN, Import map](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script/type/importmap)
- [MDN, rel=modulepreload](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/modulepreload)
- [MDN, @layer](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@layer)
- [MDN, Using Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)
- [web.dev, The service worker lifecycle](https://web.dev/articles/service-worker-lifecycle)
- [web.dev, Baseline](https://web.dev/baseline)
- [Web platform status, dati Baseline](https://webstatus.dev/)
- [HTML Standard, Custom elements](https://html.spec.whatwg.org/multipage/custom-elements.html)
