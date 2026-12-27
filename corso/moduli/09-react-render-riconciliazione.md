---
titolo: React, render e riconciliazione
parte: III React e rendering
tappa: 5
durata: 120
prerequisiti: [1, 2, 5, 8]
covers-paths:
  - step5_react_csr/step5_react_csr/src/main.jsx
  - step5_react_csr/step5_react_csr/src/App.jsx
  - step5_react_csr/step5_react_csr/src/components/StepButton.jsx
  - step5_react_csr/step5_react_csr/src/components/TuneChannel.jsx
  - step5_react_csr/step5_react_csr/src/hooks/useSequencer.js
---

# 9. React, render e riconciliazione

Se a ogni cambiamento di stato si ridescrive l'intera interfaccia, come si evita di ricostruirla? React risponde separando due lavori che nelle tappe 0-4 erano fusi: calcolare come deve essere la pagina e modificare il DOM. Questo modulo segue un tick del sequencer attraverso i due lavori e conta, con numeri misurati, che cosa si risparmia e che cosa no.

## Che cosa saprai fare

- Distinguere elemento, componente, istanza e nodo DOM.
- Seguire un aggiornamento nelle fasi di innesco, render e commit.
- Applicare a mano le regole della riconciliazione, con e senza chiavi.
- Dire quando `memo` salta davvero un render, e accorgerti quando non lo fa.
- Aggiornare array e oggetti di stato senza mutarli.

## Il problema

Nelle tappe 0-4 la vista è una funzione imperativa. Dopo ogni modifica del modello si percorrono i passi e si corregge la classe di ciascuno. Funziona, ma chi scrive deve tenere presenti due cose insieme: lo stato nuovo e quello che il DOM contiene già. Con sei variabili di stato, ognuna modificabile in momenti diversi, i percorsi da un aspetto all'altro si moltiplicano, e una correzione dimenticata lascia sullo schermo un valore che il modello non ha più.

React cambia la domanda. Il programma descrive l'interfaccia per uno stato dato, come se la pagina nascesse ogni volta da zero. Il passaggio dal vecchio aspetto al nuovo è compito della libreria. Si scrive, in breve, `ui = f(stato)`.

La formula ha un prezzo, che il materiale originale non dichiara: `f` va eseguita. Il commento di testa di `useSequencer.js` sostiene che con il Virtual DOM l'aggiornamento O(n) "non esiste più". Vedremo che esiste ancora, spostato dal DOM al JavaScript.

## Elementi, componenti, nodi

JSX è una sintassi per chiamate di funzione. Vite, tramite il plugin di React, compila questa riga:

```jsx title="esempio"
<StepButton index={3} active={true} onClick={suona} />
```

in una chiamata a `jsx` del modulo `react/jsx-runtime` (nelle versioni più vecchie, a `React.createElement`). Il risultato è un *elemento*: un oggetto semplice e immutabile che contiene un tipo, le props e l'eventuale chiave.

```js title="esempio"
{ type: StepButton, key: null, props: { index: 3, active: true, onClick: suona } }
```

L'elemento non è un bottone e non è un nodo. È un'annotazione: "qui voglio uno StepButton con queste props". Crearlo costa quanto creare un oggetto, e React non ha ancora chiamato `StepButton`.

Il *componente* è la funzione. L'*istanza* è ciò che React conserva fra un render e l'altro per un componente in una certa posizione dell'albero: lo stato, i ref, gli effetti. React la rappresenta internamente con una struttura chiamata *fiber*. Il *nodo DOM* è l'oggetto del browser, e nasce solo per i tipi scritti come stringhe, come `'div'`.

L'espressione "Virtual DOM" indica l'albero di elementi e di istanze tenuto in memoria. È un nome comodo ma ambiguo, e la documentazione attuale di React preferisce parlare di render, commit e riconciliazione. Useremo questi termini.

## Innesco, render, commit

Un aggiornamento attraversa tre momenti.

Il primo è l'innesco: il montaggio iniziale con `root.render()` oppure la chiamata a una funzione di stato come `setActiveIndex`. Quella chiamata non esegue subito il componente. Mette in coda una richiesta, e React raggruppa le richieste arrivate nello stesso compito.

Il secondo è il *render*: React chiama la funzione del componente, riceve elementi, li confronta con quelli del giro precedente e prosegue nei figli. In questa fase il DOM non viene toccato. Per questo un componente deve essere puro rispetto a props, stato e contesto: React può chiamarlo due volte, interromperlo o scartarne il risultato.

Il terzo è il *commit*: React applica al DOM le differenze trovate, aggiorna i ref e pianifica gli effetti. Se il confronto non ha trovato differenze, il commit non modifica alcun nodo.

"Il componente è stato ridisegnato" significa quindi "la sua funzione è stata chiamata". Non dice nulla sul DOM. Confondere i due significati è l'origine di gran parte delle discussioni sulle prestazioni di React.

### Un tick, passo per passo

Il sequencer suona e l'indice attivo passa da 3 a 4. Seguiamo che cosa accade nella tappa 5.

1. `setInterval` chiama `tick`, che chiama `setActiveIndex` con una funzione. React accoda la richiesta.
2. React chiama `App`. `useSequencer` restituisce `activeIndex` uguale a 4 e `App` costruisce da capo tutti i suoi elementi: controlli, 16 canali, 16 passi, pannello.
3. React confronta. La testata è uguale, il testo `step 04` è diventato `step 05`: annotato.
4. Per ognuno dei 16 canali React trova un `TuneChannel` avvolto in `memo`. Quattordici hanno le stesse props e la loro funzione non viene chiamata; due vengono eseguiti.
5. Per ognuno dei 16 passi React trova uno `StepButton`, anch'esso in `memo`. Li esegue tutti e sedici, per un motivo che vedremo fra poco.
6. Nel commit React cambia due classi di LED, due classi di passo e un testo.

Il conteggio dell'ultimo punto è misurato: 5 mutazioni per tick. Con sedici passi o con cinquecento resterebbero 5. Questo è il risparmio reale.

## Che cosa si risparmia davvero

Il materiale originale riassume così: il Virtual DOM elimina O(n). La formulazione corretta distingue i due lavori.

| Lavoro | Tappe 0-4 | React senza memoizzazione |
|---|---|---|
| Descrivere l'interfaccia | non esiste | O(n): si creano n elementi e si eseguono n componenti |
| Confrontare | sta dentro il ciclo sul DOM | O(n): si confrontano n elementi |
| Modificare il DOM | n chiamate, anche dove non cambia nulla | solo le differenze |

React evita operazioni DOM inutili e soprattutto evita a chi scrive di elencarle. Non evita di attraversare l'albero. In certi casi fa più lavoro di un codice imperativo scritto bene: chi sa che cambiano solo due passi può aggiornare due classi senza confrontare niente. In cambio, quel sapere va mantenuto a mano in ogni gestore.

Va corretta anche l'affermazione, nell'appendice A del documento, che React calcoli "il minimo numero di operazioni DOM". Trovare la distanza minima fra due alberi qualsiasi ha un costo cubico nel numero dei nodi con gli algoritmi noti citati dalla vecchia documentazione di React. La riconciliazione usa invece regole approssimate, lineari, che danno un risultato buono nei casi comuni. Più avanti c'è un controesempio in cui sposta due nodi dove ne basterebbe uno.

### memo, e perché qui non funziona

`memo` avvolge un componente e aggiunge una regola: se le nuove props sono uguali alle precedenti, confrontate una per una con `Object.is`, la funzione non viene chiamata. Così il render dei figli smette di dipendere da n. `StepButton` è avvolto in `memo`, e il commento del file promette che "gli altri 15 StepButton non vengono toccati". Ecco però come lo usa `App`:

```jsx title="step5_react_csr/step5_react_csr/src/App.jsx"
                <StepButton
                  key={i}
                  index={i}
                  active={i === activeIndex}
                  on={steps[i]}
                  onClick={() => toggleStep(i)}
                />
```

`() => toggleStep(i)` crea un oggetto funzione nuovo a ogni render di `App`. `Object.is` fra due funzioni create in momenti diversi è falso, anche se il testo è identico. Quindi `onClick` cambia sempre, `memo` confronta le props, trova la differenza ed esegue comunque. Si paga il confronto senza ottenere il salto.

Un contatore inserito nei componenti, con react-dom 18.3.1 di produzione montato in jsdom, dà questi numeri (metodo completo in `misure/tappe-5-8.md`):

| Operazione | `StepButton` eseguiti, originale | con gestore stabile | Mutazioni DOM |
|---|---|---|---|
| tick a regime | 16 | 2 | 5 |
| click su un passo | 16 | 1 | 1 |

`TuneChannel`, invece, riceve `onCycle={cycleSoundType}`, cioè la stessa funzione conservata da `useCallback`, e ne vengono eseguiti 2 su 16. La correzione è fare lo stesso con i passi: passare `toggleStep` e lasciare che sia il figlio ad aggiungere il proprio indice.

```jsx title="esempio"
// in App
<StepButton key={i} index={i} active={i === activeIndex} on={steps[i]} onToggle={toggleStep} />

// in StepButton
<div className={classe} onClick={() => onToggle(index)}>
```

La freccia dentro `StepButton` è di nuovo una funzione nuova a ogni render, ma finisce su un `div`, che non è un componente memoizzato: non c'è niente da saltare. C'è un residuo: `toggleStep` dipende da `soundTypes`, quindi cambiare un suono riesegue tutti i passi. È corretto ed è raro.

Dal 2025 è stabile anche il React Compiler, uno strumento di build che inserisce questa memoizzazione da solo, funzioni comprese, nei componenti che rispettano le regole di React. Non va dato per attivo: nella tappa 5 non c'è. Con o senza compilatore, `App` resta da eseguire e i sedici elementi da confrontare con i precedenti, salvo che siano riusati anch'essi; il compilatore riduce il lavoro, non cambia il modello.

Con sedici passi nessuno di questi costi si percepisce. La lezione è un'altra: un'ottimizzazione non misurata può essere assente senza che nulla lo segnali.

### Passare i figli già pronti

C'è un modo di saltare un render senza `memo`: fare in modo che l'elemento sia lo stesso oggetto. Se un componente tiene lo stato che cambia spesso e riceve il resto come `children`, quegli elementi li ha creati il genitore, che non viene rieseguito.

```jsx title="esempio"
<Orologio>
  <Pannello />
</Orologio>
```

Quando `Orologio` cambia stato React ritrova lo stesso elemento `Pannello` e si ferma lì. Provato con react-dom 19.3.1 in jsdom: cinque aggiornamenti rieseguono `Pannello` cinque volte se `Orologio` lo scrive nel proprio corpo, nessuna se lo riceve. Conviene quindi spostare lo stato vicino a chi lo usa prima di aggiungere memoizzazione.

## Le regole della riconciliazione

React confronta gli elementi nuovi con quelli vecchi posizione per posizione, e applica due ipotesi.

La prima riguarda il tipo. Se nella stessa posizione il tipo è lo stesso, React conserva l'istanza e il nodo e aggiorna le props cambiate. Se il tipo è diverso, smonta tutto il sottoalbero vecchio e ne monta uno nuovo, perdendo lo stato interno, il testo scritto nei campi e lo scorrimento. Ne segue che un componente non va mai definito dentro un altro: a ogni render sarebbe una funzione nuova, quindi un tipo nuovo.

La seconda riguarda i fratelli in un elenco. L'identità di un figlio è la sua `key`, se c'è, altrimenti la posizione. Le chiavi devono essere uniche fra fratelli, non nell'intera pagina, e stabili nel tempo.

### Un esempio svolto

L'elenco `kick, snare` diventa `hat, kick, snare`. Senza chiavi le identità sono 0, 1 e 2.

- Posizione 0: prima `kick`, ora `hat`. Stesso tipo, si aggiorna il testo.
- Posizione 1: prima `snare`, ora `kick`. Si aggiorna il testo.
- Posizione 2: prima niente. Si crea un nodo con `snare`.

Tre operazioni, e il risultato visibile è giusto. Ma se ogni riga conteneva un campo di testo o uno stato proprio, quello di `kick` ora sta accanto a `hat`. L'errore riguarda la correttezza prima della velocità. Con le chiavi uguali ai nomi, `kick` e `snare` vengono riconosciuti e si crea un solo nodo.

Per i riordini React scorre i nuovi figli e ricorda la posizione vecchia più alta fra quelli già incontrati. Un figlio che stava prima di quella soglia va spostato. Da `a, b, c` a `c, a, b`:

1. `c` stava in 2. La soglia sale a 2 e `c` non si muove.
2. `a` stava in 0, meno di 2: si sposta.
3. `b` stava in 1, meno di 2: si sposta.

Due spostamenti, quando ne sarebbe bastato uno: portare `c` in testa. È il controesempio promesso. Nel verso opposto, da `a, b, c` a `b, c, a`, ne basta uno anche a React.

Nella demo seguente puoi scrivere nei campi e poi inserire o riordinare le tracce, con chiave uguale all'indice e con chiave stabile.

<div data-demo="riconciliazione"></div>

### Quando l'indice va bene

`key={i}` è un difetto se gli elementi si inseriscono, si tolgono o si riordinano. Nella barra dei passi l'elenco ha lunghezza fissa e il passo 5 è, per definizione, quello in posizione 5: l'indice è la sua identità. Lo stesso vale per i 16 canali. L'indice sarebbe sbagliato in un editor in cui le tracce si trascinano.

## Stato e immutabilità

React decide se c'è qualcosa da fare confrontando il valore di stato nuovo con quello vecchio tramite `Object.is`. Per un array questo significa confrontare il riferimento.

```js title="step5_react_csr/step5_react_csr/src/hooks/useSequencer.js"
    setSteps(prev => {
      const next = [...prev];
      next[i] = !next[i];
      return next;
    });
```

La copia costa sedici assegnazioni e produce un riferimento diverso. Se il codice facesse `prev[i] = !prev[i]; return prev;` il contenuto cambierebbe, ma il riferimento no: React può concludere che non è successo nulla e lasciare lo schermo fermo. Il difetto è insidioso perché al tick successivo `App` viene eseguita per un'altra ragione e il passo appare acceso in ritardo.

L'immutabilità serve anche a `memo`, che fa lo stesso confronto, e rende possibile l'annullamento: conservare le versioni precedenti costa solo un riferimento ciascuna. La tappa 9 userà questa proprietà per la cronologia.

La copia dev'essere profonda solo lungo il percorso modificato. Per cambiare un passo in una griglia si copiano la griglia e la riga interessata; le altre righe restano gli stessi oggetti, e proprio questo permette a `memo` di saltarle.

## Che cosa correggere nella tappa originale

Le affermazioni seguenti sono state controllate sul codice e con i conteggi descritti sopra.

- `useSequencer.js` (righe 24-30), `App.jsx` (riga 143), il README e il documento: il diff non elimina O(n). Elimina le operazioni DOM superflue. Render e confronto restano proporzionali al numero di elementi, salvo memoizzazione.
- `StepButton.jsx` (righe 9-10): i sedici bottoni vengono tutti rieseguiti a ogni tick, perché `App.jsx` alla riga 114 passa una freccia nuova.
- `App.jsx` (righe 104-118): la funzione di `map` restituisce un frammento `<>...</>` senza chiave. Le `key` sul separatore e sul bottone stanno un livello troppo in basso: identificano i figli del frammento, mentre l'elenco è fatto di frammenti. In sviluppo React avvisa con `Each child in a list should have a unique "key" prop`, verificato. Il comportamento visibile qui è giusto perché, senza chiave, vale la posizione e la posizione non cambia mai.

La sintassi breve non accetta attributi, quindi serve il nome esteso:

```jsx title="esempio"
import { Fragment } from 'react';

<Fragment key={i}>
  {isGroupStart && <div className="sep" />}
  <StepButton index={i} active={i === activeIndex} on={steps[i]} onToggle={toggleStep} />
</Fragment>
```

Con questa modifica l'avviso scompare, e le chiavi interne non servono più.

## Esperimento guidato

Lavora su una copia della tappa 5, con `npm install` e `npm run dev`.

1. Apri la console del browser appena caricata la pagina. Trova l'avviso sulla chiave e il nome del componente indicato: `App`, cioè chi costruisce l'elenco.
2. Aggiungi `console.count('StepButton')` come prima riga del corpo di `StepButton`. Avvia il sequencer per pochi tick. In sviluppo StrictMode esegue ogni componente due volte: aspettati 32 esecuzioni per tick, non 16. Le ripetizioni possono apparire attenuate se hai i React DevTools.
3. Nel pannello Elements osserva la barra mentre il sequencer gira. I nodi che lampeggiano sono quelli modificati: due passi per tick, anche se ne sono stati eseguiti sedici. Hai davanti la differenza fra render e commit.
4. Sostituisci `onClick={() => toggleStep(i)}` con `onToggle={toggleStep}` e adatta `StepButton`. Ripeti il conteggio: 4 per tick, cioè due bottoni per due esecuzioni.
5. Clicca su un canale per cambiarne il suono e guarda il contatore. Tutti i bottoni vengono rieseguiti, perché `toggleStep` dipende da `soundTypes`.
6. Togli per un momento `<StrictMode>` da `main.jsx`, altrimenti l'aggiornatore può essere eseguito due volte e annullare da solo la mutazione. Poi cambia `toggleStep` in modo che muti `prev` e restituisca lo stesso array. Con il sequencer fermo clicca un passo: il suono si sente, il disegno non cambia. Premi play e osserva la correzione tardiva. Poi ripristina.
7. Sostituisci il frammento con `Fragment key={i}` e verifica che l'avviso non torni.

## Errori frequenti

- Definire un componente dentro un altro. A ogni render cambia il tipo, e React smonta e rimonta il sottoalbero.
- Usare `key={Math.random()}`. L'avviso sparisce, ma nessun elemento viene mai riconosciuto.
- Aggiungere `memo` senza controllare le props. Un solo oggetto, array o funzione creato durante il render lo annulla.
- Mutare lo stato e chiamare la funzione di stato con lo stesso riferimento.
- Copiare in stato ciò che si calcola da altro stato. `step 05` si ricava da `activeIndex`, e infatti la tappa non lo memorizza.
- Leggere `key` dalle props. React la trattiene per sé: se il figlio ne ha bisogno, va passata anche con un altro nome.

- Usare come chiave un nome che può ripetersi. Con `kick, snare, kick` React avvisa, e gli aggiornamenti successivi lasciano nodi orfani: passando poi a `hat`, `kick, hat` e infine `hat`, con react-dom 19.3.1 nel DOM restano due `kick` che lo stato non contiene più. Serve un identificatore assegnato alla creazione dell'elemento.
- Scrivere `{passi.length && <Elenco />}`. Con zero passi l'espressione vale `0`, e React disegna i numeri: sullo schermo compare uno zero. Si scrive `passi.length > 0 &&`.

## Laboratorio

In `laboratori/09-riconciliatore/` scrivi la logica di questo modulo senza DOM. L'esercizio A è un riconciliatore che riceve due alberi e restituisce le operazioni: aggiorna, sostituisci, crea, rimuovi, sposta. L'esercizio B, `contaRender`, calcola quanti figli vengono eseguiti con e senza `memo`, e riproduce i numeri 16 e 2 della tabella.

Procedi nell'ordine del file: `confrontaProps` serve a entrambi gli esercizi. Per `riconciliaFigli` prova prima su carta i due riordini di `a, b, c`.

```powershell
node --test laboratori/09-riconciliatore/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/09-riconciliatore/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

## Domande di verifica

1. Un tick esegue 16 `StepButton` e produce 5 mutazioni DOM. Quali fasi descrivono i due numeri?

<details><summary>Risposta</summary>

Il primo conta le funzioni chiamate nella fase di render, il secondo le modifiche applicate nel commit. Fra i due c'è il confronto: quattordici bottoni hanno restituito elementi identici ai precedenti, quindi non hanno prodotto modifiche.

</details>

2. Se si toglie `memo` da `StepButton` nella tappa originale, quanti render in più si contano per tick?

<details><summary>Risposta</summary>

Nessuno. Erano già sedici, perché `onClick` è una funzione nuova a ogni render. Si risparmia anzi il confronto delle props, che non serviva.

</details>

3. Perché le chiavi sui figli del frammento non eliminano l'avviso?

<details><summary>Risposta</summary>

Perché l'elenco prodotto da `map` contiene frammenti, e sono loro a dover essere distinti. Una chiave vale solo fra fratelli dello stesso genitore, e il genitore del bottone è il frammento.

</details>

4. In un elenco di preset ordinabile, che cosa può andare storto con `key={i}` anche se il testo mostrato è sempre giusto?

<details><summary>Risposta</summary>

Lo stato associato all'istanza, come un campo in modifica, il focus o un'animazione, resta alla posizione. Dopo un riordino si trova accanto a un preset diverso.

</details>

5. Perché `setSteps` con lo stesso array modificato può non aggiornare lo schermo?

<details><summary>Risposta</summary>

React confronta i riferimenti con `Object.is`. Il riferimento è identico, quindi può saltare il render. Il contenuto nuovo appare solo quando il componente viene eseguito per un altro motivo.

</details>

## Limite e passo successivo

Finora il componente è una funzione pura dello stato. Ma un sequencer deve anche tenere un timer, parlare con la Web Audio API e disegnare su un canvas: azioni che non sono descrizioni e che non possono stare nel render. Inoltre abbiamo usato `useState` senza chiederci come faccia una funzione a ricordare qualcosa fra una chiamata e l'altra. Il [modulo 10](10-hook-effetti-chiusure.md) apre questo meccanismo e trova due difetti reali in `useSequencer`.

## Fonti

- [React: Render and Commit](https://react.dev/learn/render-and-commit)
- [React: Preserving and Resetting State](https://react.dev/learn/preserving-and-resetting-state)
- [React: Rendering Lists](https://react.dev/learn/rendering-lists)
- [React: Updating Arrays in State](https://react.dev/learn/updating-arrays-in-state)
- [React: Conditional Rendering](https://react.dev/learn/conditional-rendering)
- [React: memo](https://react.dev/reference/react/memo)
- [React: Fragment](https://react.dev/reference/react/Fragment)
- [React Compiler: Introduction](https://react.dev/learn/react-compiler/introduction)
- [React, documentazione precedente: Reconciliation](https://legacy.reactjs.org/docs/reconciliation.html)
