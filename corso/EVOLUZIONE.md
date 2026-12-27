# Il tracciato dell'evoluzione

La stessa drum machine attraversa undici tappe principali e cinque tappe ponte. Il corso di partenza, dell'anno accademico 2018/19, prendeva a modello una drum machine che il suo documento attribuisce a un Doodle di Google del 2017: una fascia di strumenti con spie e manopole, sotto sedici tasti in quattro colori. Il riferimento del corso è la tappa 0, che segue quella descrizione; una copia dell'originale non è stata trovata. Quell'aspetto è la costante dell'esperimento. Cambia ciò che sta dietro, e ogni cambiamento risponde a un limite incontrato nella tappa prima.

Nella [vetrina](README.md#da-dove-cominciare), la pagina `macchine.html` che nasce al primo avvio del corso, le macchine si suonano una accanto all'altra, con il codice dello stesso gesto a confronto.

## La linea del tempo

L'epoca è quella in cui la tecnica era la scelta comune. Le versioni installate nelle tappe sono spesso più recenti: la tappa 4 racconta il 2015 con Webpack 5, che è del 2020, e la tappa 5 racconta il 2016 con Vite, la cui prima versione stabile è del 2021.

| Tappa | Epoca | Che cosa entra | Il limite che supera | Il costo che introduce | Moduli |
|---|---|---|---|---|---|
| 0 Vanilla | 2008-2012 | HTML, CSS, un solo script, Web Audio | Nessuno: è il punto di partenza | Stato e funzioni globali, vista riscritta a mano | [01](moduli/01-browser-come-piattaforma.md), [02](moduli/02-eventi-event-loop-mvc.md), [03](moduli/03-web-audio-sintesi.md), [04](moduli/04-il-tempo-musicale.md) |
| Ponte A, jQuery | 2006-2012 | Selettori, catene, eventi delegati, plugin | Le differenze fra i browser e il DOM prolisso | Lo stato finisce negli elementi della pagina | [23](moduli/23-jquery-e-i-plugin.md) |
| 1 Module pattern | 2010-2013 | Funzioni eseguite subito, chiusure | I nomi globali che si scontrano | L'ordine degli script resta scritto a mano | [05](moduli/05-closure-module-pattern.md) |
| 2 AMD | 2011-2014 | RequireJS, `define` | L'ordine di caricamento manuale | Le dipendenze si scoprono in rete, mentre l'utente aspetta | [06](moduli/06-amd-dipendenze-dichiarate.md) |
| 3 CommonJS | 2013-2015 | `require`, Browserify, npm, prove in Node | Il caricamento a cascata | Serve una build; il grafo dipende da chiamate, non da sintassi | [07](moduli/07-commonjs-bundle-test.md) |
| Ponte B, Backbone | 2010-2014 | Modelli osservabili, viste che ascoltano | Il ridisegno completo a ogni modifica | Cascate di eventi difficili da seguire, ascoltatori da togliere | [24](moduli/24-backbone-mvc-eventi.md) |
| 4 Moduli ES | 2015-2017 | `import`, Babel, Webpack, sostituzione a caldo | Dipendenze non analizzabili con certezza | Una configurazione da mantenere | [08](moduli/08-es-modules-webpack.md) |
| Ponte C, React a classi e Redux | 2015-2018 | Componenti a classe, uno stato solo, azioni, riduttori | Le modifiche che arrivano da ogni direzione | Molto codice per una sola azione, logica divisa nel ciclo di vita | [25](moduli/25-react-classi-redux.md) |
| 5 React nel browser | 2016-2019 | Componenti, render, hook, Vite | La vista aggiornata a mano in ogni punto | Una libreria da scaricare prima di vedere qualcosa | [09](moduli/09-react-render-riconciliazione.md), [10](moduli/10-hook-effetti-chiusure.md) |
| 6 React sul server | 2017-2020 | HTML prodotto a ogni richiesta, hydration | La pagina vuota finché non arriva lo script | Un server acceso, e due render che devono coincidere | [11](moduli/11-ssr-hydration.md) |
| 7 Generazione statica | 2020-2022 | Next.js, render durante la build | Lo stesso HTML ricalcolato a ogni visita | Il contenuto invecchia e va rigenerato | [12](moduli/12-ssg-isr.md) |
| 8 Componenti server | 2023-2026 | Componenti eseguiti solo sul server, streaming | La scelta unica per tutta la pagina | Un protocollo in più, da tenere aggiornato | [13](moduli/13-rsc-streaming.md) |
| Ponte D, segnali | 2019-2026 | Svelte 5, dipendenze registrate da sole, compilatore | Il confronto fra due descrizioni per trovare un solo cambiamento | Un linguaggio in più e un grafo invisibile | [26](moduli/26-segnali-compilatori.md) |
| 9 Client contemporaneo | 2026 | TypeScript, React 19, dominio puro, motore fuori da React | Effetti dentro lo stato, logica legata ai componenti | Più strati da conoscere | [14](moduli/14-typescript-dominio-reducer.md), [15](moduli/15-motore-audio-store-esterno.md), [16](moduli/16-design-system-accessibilita.md), [17](moduli/17-prove-misure-prestazioni.md) |
| 10 Client e server | 2026 | API, SQLite, rotte, cache dei dati, validazione | Il ritmo che vive in un browser solo | Conflitti, errori di rete, sicurezza, pubblicazione | [18](moduli/18-spa-mpa-rotte.md), [19](moduli/19-dati-remoti-cache.md), [20](moduli/20-validazione-sicurezza.md), [21](moduli/21-dal-commit-alla-produzione.md) |
| Ponte E, piattaforma nativa | 2026 | Elementi personalizzati, moduli e import map nel browser, service worker | La catena di strumenti da installare e aggiornare | Vista aggiornata a mano, richieste a cascata da governare | [27](moduli/27-piattaforma-nativa.md) |

Le epoche si sovrappongono perché una tecnica non sparisce quando arriva la successiva. E l'ordine non è una classifica: la tappa 9 torna nel browser dopo tre tappe passate a spostare il render altrove, perché una drum machine non ha pagine da indicizzare e ha bisogno di un orologio preciso.

I ponti colmano i passaggi che le undici tappe saltano. Hanno una lettera e non un numero perché si possono visitare fuori ordine: il ponte B è contemporaneo delle tappe 1-3, il ponte D convive con la tappa 9.

## Le date da ricordare

| Anno | Fatto | Tappa |
|---|---|---|
| 2009 | Nasce Node.js, e con lui l'uso di CommonJS fuori dal browser | 3 |
| 2010 | RequireJS porta AMD nel browser | 2 |
| 2011 | Browserify esegue nel browser moduli scritti per Node | 3 |
| 2013 | React diventa open source | 5 |
| 2015 | ES2015 mette i moduli nella sintassi del linguaggio | 4 |
| 2017 | React 16 introduce `hydrate` | 6 |
| 2019 | React 16.8 introduce gli hook | 5 |
| 2020 | Next.js 9.3 porta `getStaticProps`, la 9.5 rende stabile la rigenerazione incrementale; esce Webpack 5; il gruppo di React presenta i componenti server | 7, 4, 8 |
| 2021 | Vite 2, prima versione stabile | 5 |
| 2023 | Next.js 13.4 rende stabile l'App Router | 7, 8 |
| 2024 | React 19 rende stabili i componenti server; Node aggiunge `node:sqlite` | 8, 10 |
| 2025 | Il compilatore di React diventa stabile; viene corretta una vulnerabilità di gravità massima nei componenti server | 9, 8 |

## Cinque fili da seguire

Ogni colonna è una responsabilità del programma. Seguirla dall'alto in basso mostra dove si è spostata.

| Tappa | Dove sta lo stato | Come si aggiorna la vista | Chi conosce le dipendenze | Chi produce l'HTML | Come si prova |
|---|---|---|---|---|---|
| 0 | Variabili globali | `querySelectorAll` su tutti gli elementi | Chi scrive la pagina | Il file, più script | A mano |
| A | Nel DOM, in classi e `.data()` | Il gestore modifica gli elementi | Chi scrive la pagina | Il file, più script | Funzioni pure in Node, il resto nel browser |
| 1 | Chiusura privata | Come sopra | Chi scrive la pagina | Il file, più script | A mano |
| 2 | Chiusura privata | Come sopra | RequireJS, nel browser | Il file, più script | A mano |
| 3 | Chiusura privata | Come sopra | Browserify, nella build | Il file, più script | Modello, in Node |
| B | Modelli e collezioni | Ogni vista ascolta il proprio modello | Chi scrive la pagina | Il file, più script | Modelli e orologio, in Node |
| 4 | Istanza di una classe | Come sopra | Il linguaggio, verificato da Webpack | Il file, più script | Modello, in Node |
| C | Un negozio solo, cambiato da azioni | React, con `connect` a filtrare | Il linguaggio, con Vite | Il browser | Riduttori e middleware, in Node |
| 5 | `useState` nei componenti | React confronta due descrizioni | Il linguaggio, con Vite | Il browser | Non prevista |
| 6 | `useState`, con valori iniziali dal server | Come sopra | Come sopra | Il server, a ogni richiesta | Non prevista |
| 7 | `useState` nei componenti client | Come sopra | Next.js | La build | Non prevista |
| 8 | `useState` nei componenti client | Come sopra | Next.js | Server e build, per componente | Non prevista |
| D | Segnali, in una classe fuori dai componenti | Ogni nodo si aggiorna da sé quando cambia ciò che legge | Il linguaggio, con Vite e il compilatore di Svelte | Il browser | Regole e stato, in Node |
| 9 | Riduttore puro; il tempo sta nel motore | React, con iscrizioni mirate | Il linguaggio, più i tipi | Il browser | Dominio, motore, interfaccia, stile |
| 10 | Bozza nel client, ritmi nel database | Come sopra, più la cache dei dati remoti | Come sopra, con uno schema condiviso | Il browser | Come sopra, più server e percorso completo |
| E | Classe con campi privati che annuncia i cambiamenti | A mano, in una sola funzione | Il linguaggio, con import map | Il file, più un elemento personalizzato | Stato, orologio e service worker, in Node |

Un sesto filo è rimasto quasi fermo più a lungo di tutti: il tempo. Dalla tappa 0 alla 8 i colpi partono da `setInterval`, che risente di ogni ritardo della pagina. Così anche nei ponti A-D. La tappa 9 è la prima a programmarli in anticipo sull'orologio audio, e il ponte E riprende la stessa tecnica. È il difetto che si sente di più, e nessun cambio di framework lo aveva toccato.

## Lo stesso gesto, sedici volte

Un clic accende un passo. È il gesto più piccolo della macchina, e basta a mostrare come è cambiato il modo di scrivere. Sotto ogni estratto, che cosa oggi si terrebbe e che cosa no.

### Tappa 0: tutto nel gestore

```js title="step0_vanilla/step0_vanilla/script.js"
  selectedSteps[idx] = !selectedSteps[idx];
// ...
  if (selectedSteps[idx]) {
    triggerSound(idx);
  }
// ...
  render();
```

Si legge in dieci secondi, e per una pagina sola va ancora bene. Oggi si terrebbe l'idea, modello poi vista. Non si terrebbero lo stato globale, che chiunque può cambiare, e la chiamata a `render()` affidata alla memoria: dimenticarla lascia lo schermo in disaccordo con i dati, senza errori.

### Ponte A: lo schermo come memoria

```js title="corso/tappe-ponte/a-jquery/js/jquery.drummachine.js"
      $punto = this.$punti.eq(passo).toggleClass('clicked');
      this.accendiAudio();
      if ($punto.hasClass('clicked')) {
        this.suona(passo);
      }
```

L'array è sparito: la classe CSS è insieme il disegno e il dato. Non possono trovarsi in disaccordo, ma rinominare una classe può cancellare il ritmo, e lo stato non si prova senza una pagina. Si tiene la delega degli eventi, che oggi si scrive con `closest`. Non si tiene l'idea di leggere lo stato dallo schermo.

### Tappe 1, 2 e 3: un confine attorno allo stato

```js title="step3_commonjs_browserify/step3_commonjs_browserify/src/modules/model.js"
  toggleStep: function(i) {
    _steps[i] = !_steps[i];
  },
```

La funzione è identica nelle tre tappe. Cambia chi la consegna a chi la usa: un nome globale nella 1, un array di dipendenze nella 2, `require` nella 3. È il primo segno di maturità, `_steps` si modifica soltanto da qui. E nella 3 arriva il secondo: il modello si prova in Node, senza browser. Oggi questi formati si leggono, nel codice da mantenere, ma non si scelgono.

### Ponte B: il modello avvisa

```js title="corso/tappe-ponte/b-backbone/js/viste.js"
    events: { 'click': 'tocca' },

    initialize: function () {
      this.listenTo(this.model, 'change:acceso', this.mostraAcceso);
      this.listenTo(this.model, 'change:attivo', this.mostraAttivo);
    },
```

Il clic parla solo al modello, e la vista si aggiorna perché lo ascolta. Dai 49 `classList.toggle` della tappa 0 si passa a un attributo solo. Si tiene la separazione fra chi cambia e chi mostra. Non si tengono le copie dello stesso fatto allineate a colpi di eventi, perché l'ordine in cui arrivano non si legge da nessuna parte.

### Tappa 4: il linguaggio fa da sé

```js title="step4_webpack_es6/step4_webpack_es6/src/modules/model.js"
  toggleStep(i) {
    this._steps[i] = !this._steps[i];
  }
```

I moduli sono sintassi, e un nome sbagliato si scopre prima di pubblicare. `import` ed `export` sono la parte che si tiene per intero. Il trattino basso davanti a `_steps` è solo una promessa: oggi si scrive `#steps`, che il linguaggio fa rispettare. E un'istanza unica esportata dal modulo rende impossibile averne due.

### Ponte C: un'azione è un dato

```js title="corso/tappe-ponte/c-redux/src/riduttori/ritmo.js"
    case COMMUTA_PASSO:
      return {
        ...stato,
        accesi: stato.accesi.map((v, i) => (i === azione.indice ? !v : v)),
      };
```

Chi clicca annuncia un fatto, una funzione pura calcola lo stato successivo, e l'elenco dei fatti basta a ricostruire tutto. Costa cinque file per una sola azione. Si tiene il riduttore, che torna nella tappa 9. Non si tiene l'abitudine di mettere in un negozio globale ciò che riguarda un componente solo.

### Tappe da 5 a 8: descrivere invece di aggiornare

```js title="step5_react_csr/step5_react_csr/src/hooks/useSequencer.js"
    setSteps(prev => {
      const next = [...prev];
      next[i] = !next[i];
      return next;
    });
```

Nessuno chiama più `render()`: la vista segue lo stato. L'array si copia invece di modificarlo, perché React riconosce il cambiamento dal riferimento. Dalla tappa 5 alla 8 il gesto non cambia: si sposta il luogo in cui nasce l'HTML, non il modo di accendere un passo. È utile saperlo prima di adottare un framework per risolvere un problema di stato. Oggi non si lascerebbero i suoni e le altre azioni esterne dentro o accanto agli aggiornatori, dove React può ripeterli.

### Ponte D: assegnare è aggiornare

```js title="corso/tappe-ponte/d-segnali/src/macchina.svelte.js"
  alternaPasso(indice) {
    this.#risveglia();
    this.passi[indice] = !this.passi[indice];
    if (this.passi[indice]) this.#audio.suona(indice);
  }
```

Sembra la tappa 0, ma `passi` è uno stato osservato: chi lo legge viene registrato, e l'assegnazione aggiorna solo quel punto. Un clic esegue una funzione e modifica un nodo. Si tiene l'idea che le dipendenze si scoprano da sole. Il costo sta in ciò che non si vede: un compilatore riscrive questo codice, e un valore copiato fuori dalla classe smette di aggiornarsi.

### Tappa 9: una regola, provata da sola

```ts title="step9_react_vite_ts/src/dominio/riduttore.ts"
    case 'passo/cicla':
      if (azione.passo < 0 || azione.passo >= PASSI) return brano;
      return suTraccia(brano, azione.voce, (t) => ({
        ...t,
        passi: t.passi.map((v, i) => (i === azione.passo ? SUCCESSIVA[v] : v)),
      }));
```

La regola non conosce React, il suono o la pagina. È una funzione da valore a valore, quindi si prova in una riga, si annulla conservando il valore precedente e si riusa altrove. I tipi escludono un'azione che non esiste prima di eseguirla. Il suono parte dal gestore dell'evento, il tempo sta nel motore. L'esperienza qui non è la quantità di strumenti, è sapere dove passa ogni confine.

### Tappa 10: il gesto esce dal browser

La regola è la stessa della tappa 9, riga per riga. Attorno compaiono le domande di un sistema condiviso. Chi ha modificato il ritmo mentre lo tenevo aperto? Che cosa succede se la risposta non arriva? Il server si fida di ciò che riceve? Ogni salvataggio dichiara da quale versione parte, il server rifiuta quelli nati da una versione superata, e il client conserva il lavoro e propone come uscirne.

### Ponte E: di nuovo senza build

```js title="corso/tappe-ponte/e-piattaforma/js/elemento.js"
    this.#trova('#bar', HTMLElement).addEventListener('click', (evento) => {
      const indice = this.#passi.findIndex((p) => p === trovaAntenato(evento, '.step'));
      if (indice < 0) return;
      motore.risveglia();
      if (this.#stato.inverti(indice)) motore.prova(indice);
    }, { signal });
```

Le stesse tre parti della tappa 0, trovare l'indice, cambiare il modello, suonare, ma con un confine attorno a ciascuna. Lo stato è privato per il linguaggio, annuncia i cambiamenti con `EventTarget`, e un solo segnale toglie ogni ascoltatore. La vista si riscrive ancora a mano: è il punto in cui la piattaforma si ferma e i framework cominciano a servire.

### Che cosa vuol dire "più senior"

| Domanda | Tappa 0 | Tappe 9 e 10 |
|---|---|---|
| Chi può cambiare lo stato? | Qualunque riga | Solo il riduttore |
| Che cosa accade se dimentico un caso? | Lo scopre l'utente | Lo segnala il compilatore |
| Come so che funziona ancora? | Riprovo a mano | 50 prove, più 108 fra server e client nella 10 |
| Che cosa vede chi non usa il mouse? | Niente | Ogni comando, con nome e stato |
| Che cosa accade quando la rete cade? | Non si pone | Il lavoro resta e l'errore si legge |
| Quanto codice serve? | Un file | Decine di file |

L'ultima riga conta quanto le altre. La tappa 0 è la risposta giusta per una dimostrazione di un pomeriggio, la 10 per un prodotto che più persone usano e mantengono. Scegliere il gradino adatto al problema, e saperne dire il costo, è la competenza che il corso vuole allenare.

## Gli strumenti di costruzione

La drum machine cambia anche perché cambia ciò che sta fra il file scritto e il file servito.

| Periodo | Strumenti | Che cosa fanno | Nel corso |
|---|---|---|---|
| Fino al 2011 | Nessuno, o la concatenazione degli script | Il file scritto è quello servito | Tappe 0-2, ponte A |
| 2012-2014 | Grunt (2012), Gulp (2013) | Eseguono una lista di compiti: unire, ridurre, controllare | Ponte B |
| 2011-2015 | Browserify (2011), Webpack (1.0 nel 2014) | Seguono il grafo delle dipendenze e producono un file | Tappe 3 e 4 |
| 2015-2018 | Babel, Rollup (2015) | Traducono la sintassi nuova, tolgono il codice mai importato | Tappa 4, ponte C |
| 2020-2025 | esbuild (0.1 nel 2020), Vite (2.0 nel 2021) | In sviluppo servono i moduli al browser senza impacchettarli | Tappe 5, 6 e 9 |
| 2026 | Vite 8 con Rolldown (marzo), TypeScript 7 in codice nativo (luglio) | Un solo motore per sviluppo e pubblicazione, controllo dei tipi più rapido | Tappe 9 e 10, ponte D |
| 2026 | Di nuovo nessuno, quando basta | Il browser risolve i nomi con le import map | Ponte E |

I linguaggi seguono lo stesso percorso. TypeScript compare nel 2012 e arriva alla 1.0 nel 2014, ma nel corso entra alla tappa 9, quando il dominio è abbastanza ricco da ripagarne il costo.

## I fogli di stile

Il CSS della macchina è quasi identico in tutte le tappe, ed è voluto: l'aspetto è la costante. Attorno, però, anche il modo di scrivere gli stili è cambiato.

| Periodo | Approccio | Problema affrontato |
|---|---|---|
| Fino al 2012 | Un foglio globale, disposizione con `float` | Nessuno strumento dedicato |
| 2010-2016 | Preprocessori, come Less e Sass | Ripetizione di colori e regole, mancanza di variabili |
| 2014-2018 | PostCSS (2013), moduli CSS, stili nel JavaScript con styled-components (2016) | Nomi globali che si scontrano: lo stesso problema della tappa 1, per le classi |
| 2017-2026 | Classi di utilità con Tailwind (1.0 nel 2019, 4.0 nel 2025) | Fogli che crescono senza che nessuno osi cancellare |
| 2022-2026 | CSS nativo: variabili, livelli, annidamento, `:has()` | Strumenti diventati superflui |

La tappa 9 usa l'ultima riga. La colonna che suona si accende con `:has()`, senza un render in più, e i colori sono variabili dichiarate in un punto solo.

## Che cosa ha assorbito il browser

Molte librerie sono servite da prova generale per la piattaforma. La colonna indica quando una funzione è arrivata in tutti i browser principali, secondo i dati Baseline.

| Funzione nativa | In tutti i browser dal | Che cosa sostituisce |
|---|---|---|
| Flexbox | settembre 2015 | `float` e librerie di griglie |
| Classi | marzo 2016 | Costruttori scritti a mano, `extend` di Backbone |
| `fetch` | marzo 2017 | `$.ajax` |
| Variabili CSS | aprile 2017 | Una parte dei preprocessori |
| Moduli ES | maggio 2018 | RequireJS, e i bundler durante lo sviluppo |
| Elementi personalizzati | gennaio 2020 | Plugin di jQuery, una parte dei componenti |
| Web Audio senza prefissi | aprile 2021 | Plugin e adattatori |
| Livelli di cascata | marzo 2022 | Guerre di specificità |
| Import map | marzo 2023 | La configurazione dei nomi di RequireJS |
| Annidamento CSS e `:has()` | dicembre 2023 | Preprocessori, classi messe sul contenitore da JavaScript |

Quello che manca ancora è altrettanto istruttivo: nessuna funzione nativa aggiorna la vista a partire dallo stato. È il motivo per cui nel 2026 si sceglie ancora un framework.

## Quanto JavaScript arriva al browser

| Tappa | Grezzo | Compresso |
|---|---:|---:|
| 0 | 21,8 kB | 5,7 kB |
| Ponte A | 93,8 kB | 32,0 kB |
| 1 | 22,0 kB | 5,6 kB |
| 2, senza RequireJS | 21,5 kB | 7,2 kB |
| 3 | 20,9 kB | 6,2 kB |
| Ponte B | 150,6 kB | 52,2 kB |
| 4 | 8,6 kB | 2,7 kB |
| Ponte C | 238,2 kB | 74,4 kB |
| 5 | 151,7 kB | 49,0 kB |
| 6 | 151,2 kB | 48,8 kB |
| 7 | 309,4 kB | 90,1 kB |
| 8 | 309,4 kB | 90,1 kB |
| Ponte D | 53,7 kB | 20,8 kB |
| 9 | 231,6 kB | 72,5 kB |
| 10 | 361,3 kB | 109,3 kB |
| Ponte E, senza service worker | 22,8 kB | 9,0 kB |

Misure del 24 dicembre 2026, e del 25 per le tappe 9 e 10 e il ponte E, con gzip al livello 9, file per file; metodo e versioni sono in `misure/`. Vite stampa per le ultime due tappe un valore compresso di poco più alto, perché comprime a un livello inferiore. Le tappe 0-3, il codice proprio dei ponti A e B e il ponte E non sono minificati; la tappa 4 sì, quindi il calo dalla 3 alla 4 non è merito dei moduli. Il salto vero è fra 4 e 5: è il peso di React, pagato in cambio di una vista che non si aggiorna più a mano.

## Che cosa è rimasto uguale

![Le undici tappe e i cinque ponti affiancati durante la riproduzione: stesso pannello grigio, stessi tasti rossi, arancio, gialli e bianchi](misure/confronto-tappe.png)

L'aspetto. Ogni tappa mostra la stessa macchina: fascia degli strumenti con spie e manopole, sedici tasti in quattro colori. Le tappe 1-8 erano state distribuite ciascuna con una tinta propria; un blocco in coda ai loro fogli di stile, segnalato da un commento, le riporta ai colori della tappa 0 e rimette in fila i tasti delle tappe 6-8, che uno `<span>` di troppo ammassava a sinistra. Resta diversa solo la linea dell'oscilloscopio, disegnata dal codice. C'è poi una differenza dovuta alle funzioni: in origine ogni tasto suona lo strumento che gli sta sopra, mentre dalla tappa 9 ogni strumento ha i propri sedici passi. Le file di tasti sono perciò sei, e il canale con spia e manopola sta a sinistra della sua fila.

È rimasto uguale anche il ciclo di fondo: un gesto cambia lo stato, lo stato produce la vista. La tappa 0 lo scrive per esteso in poche righe. Tutte le altre cambiano chi se ne occupa.

## Fonti

Le date delle versioni vengono dal registro npm; il metodo e i valori completi sono in `misure/date.md`. Per i progetti nati prima di npm la data del registro non è quella di nascita.

- [webpack, Webpack 5 release](https://webpack.js.org/blog/2020-10-10-webpack-5-release)
- [Vite, Announcing Vite 2.0](https://vite.dev/blog/announcing-vite2)
- [Next.js 9.3](https://nextjs.org/blog/next-9-3)
- [Next.js, getStaticProps e cronologia delle versioni](https://nextjs.org/docs/pages/api-reference/functions/get-static-props)
- [React v19](https://react.dev/blog/2024/12/05/react-19)
- [React, vulnerabilità nei componenti server](https://react.dev/blog/2025/12/03/critical-security-vulnerability-in-react-server-components)
- [web-features, i dati Baseline](https://github.com/web-platform-dx/web-features)
- [Vite 8](https://vite.dev/blog/announcing-vite8)
- [Announcing TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)
- [RequireJS, History](https://requirejs.org/docs/history.html)
- [8th Light, A History of JavaScript Modules and Bundling](https://8thlight.com/insights/a-history-of-javascript-modules-and-bundling-for-the-post-es6-developer)
