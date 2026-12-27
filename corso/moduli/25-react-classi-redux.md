---
titolo: React con le classi e Redux
parte: VI Le tappe ponte
tappa: Ponte C, fra 4 e 5
durata: 130
prerequisiti: [2, 5, 8, 9, 10, 14]
covers-paths:
  - corso/tappe-ponte/c-redux/src/azioni/tipi.js
  - corso/tappe-ponte/c-redux/src/azioni/creatori.js
  - corso/tappe-ponte/c-redux/src/riduttori/ritmo.js
  - corso/tappe-ponte/c-redux/src/middleware/suono.js
  - corso/tappe-ponte/c-redux/src/middleware/orologio.js
  - corso/tappe-ponte/c-redux/src/negozio.js
  - corso/tappe-ponte/c-redux/src/componenti/Passo.jsx
  - corso/tappe-ponte/c-redux/src/componenti/Oscilloscopio.jsx
  - corso/tappe-ponte/c-redux/src/misura.jsx
  - corso/tappe-ponte/c-redux/cronologia.mjs
  - step4_webpack_es6/step4_webpack_es6/src/modules/ui.js
  - step9_react_vite_ts/src/dominio/riduttore.ts
---

# 25. React con le classi e Redux

Come si scriveva un'applicazione React prima degli hook, e perché tanti progetti le affiancavano Redux? La tappa 5 comincia dagli hook, usciti con React 16.8 nel febbraio 2019. Il ponte C ricostruisce lo stile precedente: componenti a classe, un negozio solo per lo stato, `connect` a unire i due. È codice che si incontra ancora, e una delle sue idee, il riduttore, torna nella tappa 9.

## Che cosa saprai fare

- Seguire un'azione dal clic allo schermo, passando per middleware, riduttore e `connect`.
- Spiegare perché un riduttore deve essere puro, e che cosa si perde quando non lo è.
- Correggere un gestore che ha perso `this`.
- Prevedere quali componenti si ridisegnano dopo un'azione, e verificarlo contando.
- Riconoscere questo codice in un progetto e tradurlo nella forma attuale.

## Il problema

Nella tappa 4 un clic su un passo esegue tre istruzioni.

```js title="step4_webpack_es6/step4_webpack_es6/src/modules/ui.js"
      step.addEventListener('click', () => {
        Audio.trigger(Model.getSoundType(index));
        Model.toggleStep(index);
        _render();
      });
```

Il gestore deve sapere che esiste un suono, che esiste un modello e che dopo ogni modifica va chiamato `_render`. Chi legge lo stato non sa da dove è arrivata una modifica, perché ogni punto con un riferimento a `Model` può farne una.

React toglie la chiamata a `_render`, ma apre un'altra domanda. Se lo stato vive nei componenti, dove si mette un dato che serve a due rami lontani dell'albero? Il passo attivo accende un tasto nella barra, una spia nella fascia degli strumenti e il contatore in alto. Si può alzarlo fino all'antenato comune e farlo scendere come proprietà, livello dopo livello, attraverso componenti che non lo usano. Redux propone di toglierlo dall'albero.

## Una direzione sola

Il giro ha un verso unico. Un gesto produce un'*azione*, un oggetto semplice che dice che cosa è accaduto. Il negozio la passa al *riduttore*, che dallo stato corrente calcola il successivo. Gli iscritti vengono avvisati e la vista si adegua. Nessuna freccia torna indietro: la vista non scrive mai sullo stato.

La documentazione di Redux riassume il disegno in tre principi. Lo stato globale sta in un solo negozio. È in sola lettura, e si cambia soltanto inviando un'azione. I cambiamenti sono scritti come funzioni pure. Ecco la regola per accendere un passo.

```js title="corso/tappe-ponte/c-redux/src/riduttori/ritmo.js"
    case COMMUTA_PASSO:
      return {
        ...stato,
        accesi: stato.accesi.map((v, i) => (i === azione.indice ? !v : v)),
      };
```

*Puro* significa stesso ingresso, stessa uscita, nessun effetto. Le conseguenze sono pratiche. Se lo stato dipende solo dalle azioni, l'elenco delle azioni basta a ricostruirlo. Se lo stato precedente non viene toccato, un confronto fra riferimenti dice se qualcosa è cambiato. Un `Math.random()` nel riduttore rompe la prima proprietà, un `stato.accesi[i] = true` la seconda.

La macchina divide lo stato in tre fette, `ritmo`, `trasporto` e `audio`, ciascuna con il proprio riduttore. `combineReducers` ne fa uno solo: chiama ogni riduttore con la sua fetta e costruisce un oggetto nuovo soltanto se almeno una fetta ha cambiato riferimento. Altrimenti restituisce quello ricevuto. È un dettaglio da cui dipende tutto il risparmio che misureremo.

## Gli effetti stanno nel middleware

Il riduttore non può suonare né avviare un timer. In questa macchina lo fa un *middleware*, una funzione che avvolge `dispatch`. Ha tre livelli: riceve il negozio, poi l'anello seguente della catena, poi ogni azione.

```js title="corso/tappe-ponte/c-redux/src/middleware/orologio.js"
  return (store) => (next) => (azione) => {
    const esito = next(azione);
    if (![AVVIA, FERMA, IMPOSTA_BPM].includes(azione.type)) return esito;

    clearInterval(timer);
    const { suona, bpm } = store.getState().trasporto;
    timer = suona
      ? setInterval(() => store.dispatch(avanza()), Math.round(60000 / bpm))
      : null;
    return esito;
  };
```

`next` consegna l'azione al resto della catena, in fondo alla quale c'è il riduttore. Prima di quella chiamata `getState()` restituisce lo stato vecchio, dopo restituisce il nuovo. Qui serve il secondo: l'orologio legge ciò che il riduttore ha deciso. `store.dispatch` invece ricomincia dall'inizio, quindi ogni battito `AVANZA` attraversa anche il middleware del suono, che controlla se il passo raggiunto è acceso.

Il montaggio sta in un file solo. Il nome della funzione richiede una spiegazione.

```js title="corso/tappe-ponte/c-redux/src/negozio.js"
import {
  applyMiddleware, combineReducers, compose, legacy_createStore as createStore,
} from 'redux';
```

Da Redux 4.2, dell'aprile 2022, `createStore` è segnalato come superato, e Redux 5 conserva il segno. È un'annotazione che l'editor mostra barrando il nome: nessun avviso in esecuzione, nessuna rimozione prevista. Serve a indirizzare verso Redux Toolkit. `legacy_createStore` è la stessa funzione senza il segno. Dalla versione 9.3 di React Redux, del maggio 2026, vale lo stesso per `connect` e `legacy_connect`.

## Classi, this e ciclo di vita

Un componente a classe riceve le proprietà in `this.props`, conserva lo stato locale in `this.state` e descrive la vista in `render()`.

```jsx title="corso/tappe-ponte/c-redux/src/componenti/Passo.jsx"
export class Passo extends PureComponent {
  constructor(props) {
    super(props);
    // Senza questo legame, quando React chiama il gestore `this` vale undefined.
    this.alClic = this.alClic.bind(this);
  }

  alClic() {
    this.props.commutaPasso(this.props.indice);
  }
```

In JavaScript `this` non appartiene alla funzione: lo decide la forma della chiamata. `passo.alClic()` lo lega a `passo`. Ma `onClick={this.alClic}` consegna a React la sola funzione, che verrà chiamata senza niente davanti al punto. Il corpo di una classe è sempre in modo strict, quindi `this` vale `undefined`. `bind` crea nel costruttore una funzione con `this` fissato.

React avvisa il componente nei momenti importanti: `componentDidMount` dopo il primo inserimento nel DOM, `componentDidUpdate` dopo ogni aggiornamento, `componentWillUnmount` prima della rimozione. L'oscilloscopio li usa tutti e tre.

```jsx title="corso/tappe-ponte/c-redux/src/componenti/Oscilloscopio.jsx"
  componentDidMount() {
    this.ridimensiona();
    window.addEventListener('resize', this.ridimensiona);
    if (this.props.attivo) this.disegna();
  }

  componentDidUpdate(precedenti) {
    if (this.props.attivo && !precedenti.attivo) this.disegna();
  }

  componentWillUnmount() {
    window.removeEventListener('resize', this.ridimensiona);
    cancelAnimationFrame(this.fotogramma);
  }
```

Le faccende sono due, seguire la finestra e animare la linea, ma il codice è diviso per momento e non per faccenda. Chi aggiunge un ascoltatore deve ricordarsi di toglierlo in un altro metodo, e nulla segnala la dimenticanza. Con `useEffect` avvio e pulizia stanno nella stessa funzione, e ogni faccenda ha la sua.

C'era un secondo limite: le classi non avevano un modo diretto per condividere logica con stato. Si usavano *componenti di ordine superiore*, funzioni che ricevono un componente e ne restituiscono uno che lo avvolge. `connect(mapStateToProps)(Passo)` è uno di questi. Avvolgendo più volte, l'albero si riempie di strati che non disegnano niente. Un hook si chiama dentro il componente e non aggiunge livelli. Condivisione della logica, metodi del ciclo di vita e `this` sono le tre motivazioni con cui il gruppo di React presentò gli hook.

## Come connect evita i render

Ogni passo dichiara che cosa gli serve dello stato.

```jsx title="corso/tappe-ponte/c-redux/src/componenti/Passo.jsx"
const mapStateToProps = (stato, { indice }) => ({
  acceso: stato.ritmo.accesi[indice],
  attivo: stato.trasporto.passoAttivo === indice,
});

export default connect(mapStateToProps, { commutaPasso })(Passo);
```

A ogni azione `connect` lavora in quest'ordine. Se lo stato intero ha lo stesso riferimento di prima, si ferma. Altrimenti esegue `mapStateToProps` e confronta il risultato con il precedente, campo per campo, con `===`. Se nessun campo è cambiato riusa le proprietà vecchie e il componente non viene chiamato. L'oggetto restituito è sempre nuovo, ma non importa, perché si confrontano i suoi campi.

Ho contato le chiamate a `render()` durante sedici battiti, con `src/misura.jsx` compilato e aperto in Chromium senza finestra, in tre allestimenti delle stesse classi. Nei due senza `connect` un solo punto legge lo stato e lo distribuisce dall'alto.

| Allestimento | Passo | Canale | Contatore | Altri | Totale |
|---|---:|---:|---:|---:|---:|
| Dall'alto, `Component` | 256 | 256 | 16 | 32 | 560 |
| Dall'alto, `PureComponent` | 32 | 32 | 16 | 0 | 80 |
| `connect` | 32 | 32 | 16 | 0 | 80 |

A ogni battito cambiano due tasti, due spie e il contatore: cinque render, che per sedici fanno 80. La tabella dice anche una cosa meno ovvia. `PureComponent`, che confronta proprietà e stato locale campo per campo prima di chiamare `render`, ottiene qui lo stesso numero. `connect` aggiunge altro: nessun antenato deve ridisegnarsi per far scendere i dati, e `App` non sa nemmeno che esista un passo attivo.

Il filtro ha un prezzo. I componenti collegati sono 36, e in una copia strumentata `mapStateToProps` è stata eseguita 576 volte in sedici battiti, cioè 36 per azione. Per questo deve essere veloce, e non deve creare array o oggetti dentro i campi: `accesi: stato.ritmo.accesi.filter(Boolean)` sarebbe diverso ogni volta e annullerebbe il filtro.

## Lo stesso gesto, quanto codice

Accendere un passo, nella tappa 4, sono le tre istruzioni viste all'inizio più un metodo del modello. Nel ponte il gestore dice soltanto che cosa è successo, `this.props.commutaPasso(this.props.indice)`, e il resto è distribuito.

| File | Che cosa contiene |
|---|---|
| `azioni/tipi.js` | La costante `COMMUTA_PASSO` |
| `azioni/creatori.js` | La funzione che costruisce l'azione |
| `riduttori/ritmo.js` | La regola |
| `middleware/suono.js` | L'anteprima sonora |
| `componenti/Passo.jsx` | `mapStateToProps`, `connect`, gestore |

Cinque file per un'azione. In cambio il componente ignora il suono, la regola si prova in Node senza browser e ogni modifica passa da un punto osservabile. Per una macchina da sedici tasti il conto è in perdita, e la tappa 5 fa bene a usare lo stato locale. Cambia quando molte parti lontane usano gli stessi dati. Neanche qui, comunque, tutto sta nel negozio: la rotazione di una manopola non interessa a nessun altro e resta in `this.state`.

C'è poi il peso. Lo script consegnato è di 238,2 kB, 74,4 kB con gzip al livello 9. Il codice della macchina, compilato a parte senza librerie, ne occupa 8,9, cioè 3,7 compressi. Il resto sono le librerie, React per primo.

## Tornare indietro nel tempo

Se lo stato è il risultato delle azioni applicate in ordine, per tornare indietro basta riapplicarne di meno. `cronologia.mjs` lo fa con i riduttori veri della macchina, senza librerie.

```js title="corso/tappe-ponte/c-redux/cronologia.mjs"
const rigioca = (azioni) => azioni.reduce(riduci, riduci({}, { type: '@@inizio' }));
```

`Array.prototype.reduce` prende una funzione `(accumulato, elemento) => accumulato`. Un riduttore ha la stessa forma, e da lì viene il nome. Questa è una parte dell'uscita di `node cronologia.mjs`:

```text title="esempio"
0  (inizio)       x.x.x.x.x.x.x.x.  120 bpm  testina 0
1  COMMUTA_PASSO  xxx.x.x.x.x.x.x.  120 bpm  testina 0
2  IMPOSTA_BPM    xxx.x.x.x.x.x.x.  140 bpm  testina 0

La storia senza la prima azione: le altre si riapplicano
   x.x.x.x.x.x.x.x.  140 bpm  testina -1
```

Si può anche togliere un'azione dal mezzo e vedere che cosa sarebbe successo. Funziona perché gli effetti sono fuori: `rigioca` attraversa solo i riduttori, quindi rileggere un'ora di esecuzione non emette un suono. Redux nacque nel 2015 proprio per mostrare questa possibilità in una conferenza.

La tappa 9 riprende l'idea e lascia la libreria. Il suo `src/dominio/riduttore.ts` ha la stessa forma.

```ts title="step9_react_vite_ts/src/dominio/riduttore.ts"
export function riduci(brano: Brano, azione: Azione): Brano {
  switch (azione.tipo) {
```

Tre differenze segnano gli anni trascorsi. Le costanti spariscono, perché è il tipo `Azione` a escludere i nomi sbagliati. Il negozio globale diventa `useReducer` in un componente. E la storia conserva gli stati invece delle azioni: costa poco, perché stati consecutivi condividono le parti non toccate.

## La forma attuale

Redux è mantenuto, e chi lo adotta oggi parte da Redux Toolkit, la cui versione 1.0 è dell'ottobre 2019. Questo estratto, eseguito in Node con la versione 2.17, sostituisce costante, creatore e regola.

```js title="esempio"
const ritmo = createSlice({
  name: 'ritmo',
  initialState: { accesi: Array(16).fill(false) },
  reducers: {
    passoCommutato(stato, { payload: indice }) {
      stato.accesi[indice] = !stato.accesi[indice];
    },
  },
});
```

L'assegnazione sembra violare la purezza, ma `stato` è una bozza della libreria Immer, che registra le scritture e produce un valore nuovo condividendo il resto. Fuori da `createSlice` la stessa riga sarebbe un errore. Nei componenti, `useSelector` e `useDispatch` prendono il posto di `connect` dalla versione 7.1 di React Redux, del giugno 2019. `useSelector` confronta il risultato con `===`: un selettore che restituisce un oggetto nuovo causa un render a ogni azione, mentre con `connect` era innocuo.

Le classi restano supportate, ma la documentazione le sconsiglia nel codice nuovo. Una cosa, nel 2026, la sanno fare solo loro: un componente che intercetta gli errori di render dei figli, con `getDerivedStateFromError`. In un progetto nato fra il 2015 e il 2018 classi e `connect` si trovano ancora ovunque. Funzionano, e si traducono un componente alla volta quando c'è un altro motivo per toccarlo.

Due avvertenze sul ponte. Vite è posteriore all'epoca, in cui si usavano Webpack e Babel: è qui perché la tappa 4 ha già mostrato quella catena e la configurazione resta breve. L'uscita è uno script classico, quindi `dist/index.html` si apre con un doppio clic. Anche React è il 19: `createRoot` prende il posto di `ReactDOM.render`, che è stato rimosso, e `propTypes`, allora comune, viene ignorato in silenzio.

## Esperimento guidato

1. Apri `corso/tappe-ponte/c-redux/dist/index.html` e la console. Esegui `const f = macchina.classi.Passo.prototype.alClic; f()`. L'errore dice che non si può leggere `props` di `undefined`: è ciò che accadrebbe a ogni clic senza `bind`.

2. Conta i render dall'esterno. React cerca `render` sul prototipo a ogni chiamata, quindi si può avvolgere a macchina accesa.

```js title="esempio"
const conteggi = {};
for (const [nome, Classe] of Object.entries(macchina.classi)) {
  const originale = Classe.prototype.render;
  Classe.prototype.render = function () {
    conteggi[nome] = (conteggi[nome] ?? 0) + 1;
    return originale.call(this);
  };
}
```

3. Clicca un passo e leggi `conteggi`: un `Passo` e una `BarraStato`, che annuncia l'audio appena attivato. Svuota l'oggetto e clicca di nuovo: un solo `Passo`.

4. Ricarica e osserva la condivisione: `const { negozio } = macchina; const a = negozio.getState()`, clicca un passo, poi `const b = negozio.getState()`. `a.ritmo === b.ritmo` è falso, `a.trasporto === b.trasporto` è vero.

5. Ora viola la regola. Ricarica ed esegui `macchina.negozio.getState().ritmo.accesi[1] = true`, poi `macchina.negozio.dispatch({ type: 'NIENTE' })`. Lo schermo non cambia: lo stato ha lo stesso riferimento e `connect` si ferma subito. Clicca il quarto tasto e si accende anche il secondo. L'errore compare lontano da chi lo ha fatto.

6. Esegui `node cronologia.mjs` nella cartella del ponte, poi sostituisci `!v` con `Math.random() < 0.5` in una copia di `ritmo.js`. L'ultima riga può dire che le due riletture non coincidono: ripeti finché accade.

## Errori frequenti

Modificare lo stato nel riduttore. `stato.accesi.push(x); return stato` conserva il riferimento, e per tutti gli iscritti non è successo nulla.

Mettere nel negozio ciò che non è un dato. Un `AudioContext`, un timer o un nodo del DOM non si copiano, non si confrontano e non si rigiocano. Nel ponte lo stato registra che l'audio è attivo, mentre il contesto vive in `src/audio.js`.

Chiamare `next` dove serviva `store.dispatch`. `next` salta i middleware precedenti: un battito inviato così dall'orologio salterebbe quelli che lo precedono nella catena.

## Laboratorio

La cartella è `laboratori/25-mini-redux/`. Scrivi `createStore`, `combineReducers` e `applyMiddleware`: bastano una sessantina di righe. I punti delicati sono gli iscritti che si tolgono durante un avviso, il riferimento da conservare quando nulla cambia e la distinzione fra `next` e `store.dispatch`. È un mini-Redux abbastanza fedele da far girare la macchina: senza dipendenze installate, `prova.test.mjs` del ponte usa la soluzione di questo laboratorio al posto della libreria.

Da `corso/`:

```powershell title="esempio"
node --test laboratori/25-mini-redux/prova.test.mjs
```

Per eseguire la soluzione di riferimento:

```powershell title="esempio"
$env:SOLUZIONE=1; node --test laboratori/25-mini-redux/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

## Domande di verifica

1. Perché il suono non può partire dal riduttore, se il riduttore è l'unico a sapere se il passo è stato acceso o spento?

<details><summary>Risposta</summary>

Perché rileggere la cronologia lo farebbe ripartire, e la funzione non sarebbe più prevedibile dai soli argomenti. Il middleware ha la stessa informazione: dopo `next(azione)` legge lo stato nuovo e vede l'esito della regola.

</details>

2. `mapStateToProps` restituisce un oggetto nuovo a ogni chiamata. Perché i componenti non si ridisegnano ogni volta?

<details><summary>Risposta</summary>

`connect` confronta i campi, non l'oggetto. Se `acceso` e `attivo` hanno gli stessi valori, riusa le proprietà precedenti. `useSelector` invece confronta il risultato intero con `===`, e lì un oggetto nuovo causa un render.

</details>

3. In `Oscilloscopio`, che cosa succede togliendo `componentDidUpdate`?

<details><summary>Risposta</summary>

La linea resta piatta. Al montaggio l'audio non è ancora attivo, quindi `componentDidMount` non avvia l'animazione. Quando `attivo` diventa vero il componente si aggiorna, ma nessuno chiama `disegna`.

</details>

4. Se `PureComponent` ottiene lo stesso numero di render, a che cosa serve `connect`?

<details><summary>Risposta</summary>

A portare i dati dove servono senza farli passare dagli antenati. Con la distribuzione dall'alto il componente in cima si ridisegna a ogni azione, crea gli elementi di tutti i figli e deve conoscere le proprietà di ciascuno.

</details>

## Limite e passo successivo

Redux rende ogni cambiamento esplicito e lo fa pagare in codice, anche dove lo stato riguarda un componente solo. Le classi, dal canto loro, dividono una stessa faccenda fra metodi diversi e condividono logica solo avvolgendo. La tappa 5 affronta il secondo limite: rileggi il [modulo 10](10-hook-effetti-chiusure.md) cercando dove sono finiti `this`, montaggio e smontaggio. Il riduttore, separato dalla libreria, si ritrova nel [modulo 14](14-typescript-dominio-reducer.md).

Resta un costo che gli hook non tolgono: a ogni battito si eseguono funzioni e confronti per scoprire che quasi nulla è cambiato. Il [modulo 26](26-segnali-compilatori.md) parte da qui.

## Fonti

- [Redux, Three Principles](https://redux.js.org/understanding/thinking-in-redux/three-principles)
- [Redux, createStore](https://redux.js.org/api/createstore)
- [Redux, A Brief History of Redux](https://redux.js.org/understanding/history-and-design/history-of-redux)
- [React Redux, connect](https://redux.js.org/react-redux/api/connect)
- [React Redux, Hooks](https://redux.js.org/react-redux/api/hooks)
- [React Redux 7.1.0, note di versione](https://github.com/reduxjs/react-redux/releases/tag/v7.1.0)
- [Redux 5.0.0, note di versione](https://github.com/reduxjs/redux/discussions/4630)
- [React, Introducing Hooks](https://legacy.reactjs.org/docs/hooks-intro.html)
- [React, Component](https://react.dev/reference/react/Component)
- [React 19, guida all'aggiornamento](https://react.dev/blog/2024/04/25/react-19-upgrade-guide)

Le date di pubblicazione dei pacchetti vengono dal registro npm, consultato il 24 dicembre 2026.
