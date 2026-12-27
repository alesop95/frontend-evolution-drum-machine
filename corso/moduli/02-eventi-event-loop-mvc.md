---
titolo: Eventi, event loop e il ciclo MVC
parte: I Fondamenta
tappa: 0
durata: 110
prerequisiti: [1]
covers-paths:
  - step0_vanilla/step0_vanilla/script.js
  - step0_vanilla/step0_vanilla/README.md
---

# 2. Eventi, event loop e il ciclo MVC

L'albero costruito nel [modulo 01](01-browser-come-piattaforma.md) sta fermo finché qualcuno non lo cambia. Quando l'utente preme uno step, chi decide quale funzione parte, in che ordine, e quando il risultato arriva sullo schermo?

## Che cosa saprai fare

- Seguire un evento lungo l'albero, distinguere `target` da `currentTarget` e sostituire molti gestori con uno solo.
- Prevedere l'ordine di esecuzione fra gestori, timer, promesse e callback di `requestAnimationFrame`.
- Scrivere un ciclo in cui lo stato è l'unica fonte e il DOM una sua conseguenza, e riconoscere i punti in cui il codice della tappa 0 non lo rispetta.
- Dire quanto costa `render()` distinguendo gli elementi visitati da quelli modificati, e misurarlo.

## Il problema

Il primo impulso, davanti a uno step da accendere, è scrivere nel gestore del clic `dot.classList.toggle('clicked')`. Funziona, e il problema arriva dopo. Per suonare, il sequencer deve sapere quali step sono accesi, e l'unico posto dove quell'informazione esiste è diventato l'insieme delle classi CSS. Per il mute bisogna spegnerli tutti e ricordare quali erano accesi, di nuovo leggendo il DOM. Ogni funzione nuova deve conoscere il modo in cui le altre scrivono sulla pagina.

Lo stesso gestore solleva una seconda domanda. Il sequencer avanza con un timer, l'oscilloscopio si ridisegna a ogni fotogramma, l'utente clicca quando vuole. Il linguaggio ha un solo thread per tutto questo: serve sapere in che ordine le cose avvengono, e che cosa succede quando una di esse ci mette troppo.

## Il viaggio di un evento

Un clic sul pallino di uno step colpisce il `.dot`, che sta nello `.step`, che sta in `#bar`. Il browser calcola il *percorso*, dalla radice al bersaglio, prima di chiamare qualsiasi funzione, poi lo percorre due volte: prima in discesa (fase di *cattura*), dalla finestra al bersaglio, poi in risalita (fase di *bubbling*), dal bersaglio alla finestra. `addEventListener` registra per la risalita, salvo chiedere `{ capture: true }`.

La tappa 0 registra un gestore per ogni step:

```js title="step0_vanilla/step0_vanilla/script.js"
document.querySelectorAll('.step').forEach(function(step) {
  step.onclick = clickOnStep;
});
```

Dentro il gestore ci sono due riferimenti da tenere distinti. `event.target` è l'elemento più interno colpito, quindi il `.dot` se si clicca sul pallino e lo `.step` se si clicca attorno. `event.currentTarget` è l'elemento su cui è registrato il gestore in esecuzione, cioè sempre lo step. Il codice usa quello giusto:

```js title="step0_vanilla/step0_vanilla/script.js"
  var idx = Number(event.currentTarget.getAttribute('step-number'));
```

Con `event.target` il clic sul pallino leggerebbe `step-number` da un elemento che non ce l'ha. `getAttribute` restituirebbe `null`, `Number(null)` vale 0, e la macchina accenderebbe il primo step: un errore che non solleva eccezioni e si manifesta solo cliccando in un cerchio di 13 pixel.

La proprietà `onclick` e `addEventListener` differiscono in un punto: la proprietà ha un solo posto, e assegnarla di nuovo sostituisce il gestore precedente, mentre `addEventListener` accumula.

### Un gestore al posto di sedici

Poiché l'evento risale, il contenitore può ascoltare per tutti. È la *delega*:

```js title="esempio"
document.querySelector('#bar').addEventListener('click', function (event) {
  const step = event.target.closest('.step');
  if (!step) return; // clic su un separatore o sul fondo della barra
  alterna(Number(step.getAttribute('step-number')));
});
```

`closest` parte dall'elemento colpito e risale finché trova un antenato che corrisponde al selettore, compreso l'elemento stesso. Con sedici step il risparmio di memoria è irrilevante. Il vantaggio vero è che gli step aggiunti o sostituiti dopo la registrazione funzionano senza altro codice, perché il gestore non sta su di loro. Conviene ricordare che non tutti gli eventi risalgono: `focus`, `blur` e `mouseenter` no, e per i primi due esistono `focusin` e `focusout`.

Le manopole mostrano il caso opposto. Per ciascuna, `script.js` registra su `document` un gestore di `mousemove` e uno di `mouseup`. Sono 32 funzioni, sedici delle quali partono a ogni movimento del mouse in qualunque punto della pagina per scoprire, quasi sempre, che nessuno sta trascinando. Basterebbe registrarle all'inizio del trascinamento e toglierle alla fine, oppure usare `setPointerCapture`, che indirizza alla manopola tutti gli eventi del puntatore fino al rilascio.

## Un solo thread e tre code

JavaScript, stili, layout e gran parte del disegno di una pagina si alternano sullo stesso thread. A decidere i turni è l'*event loop*, che nella specifica HTML ripete, semplificando, questa sequenza:

1. Prende un *task* da una coda e lo esegue fino in fondo. Sono task il lancio di uno script, la callback di un timer, la consegna di un clic.
2. Svuota la coda dei *microtask*: reazioni delle promesse, `queueMicrotask`, notifiche di `MutationObserver`. Se un microtask ne accoda un altro, anche quello si esegue adesso.
3. Se è il momento di aggiornare lo schermo, esegue le callback di `requestAnimationFrame`, poi calcola stili e layout e infine disegna.

Il passo 3 non segue ogni task. Su uno schermo a 60 Hz l'occasione arriva ogni 16,7 ms circa, e nell'intervallo possono passare molti task oppure nessuno.

Da qui discendono tre regole pratiche. Una funzione in corso non viene mai interrotta, quindi dentro `clickOnStep` nessun altro può cambiare `selectedSteps` a metà. Più modifiche al DOM nello stesso task producono un solo disegno, quello dello stato finale. E un task lungo blocca tutto: se una funzione tiene il thread per 200 ms, per 200 ms non partono timer, non si consegnano clic, non si disegna niente.

Seguiamo un caso con i numeri. La pagina suona, il timer scatta al millisecondo 1000, il fotogramma successivo è previsto a 1008, l'utente clicca a 1001.

| Istante | Che cosa esegue il thread |
|---|---|
| 1000,0 | task del timer: `clock()` cambia `activeStepIndex`, suona, chiama `render()` |
| 1000,3 | microtask: nessuno |
| 1001,0 | task del clic: `clickOnStep()` cambia `selectedSteps`, chiama `render()` |
| 1008,0 | aggiornamento: callback `drawOscilloscope`, stili, disegno |

`render()` è stata chiamata due volte e lo schermo si è aggiornato una volta sola. Le durate sono inventate per l'esempio; l'ordine è quello prescritto. Se il clic avesse tenuto il thread fino a 1050, il disegno sarebbe slittato e, a tempi più stretti, anche il battito successivo. Il [modulo 04](04-il-tempo-musicale.md) parte da qui.

`requestAnimationFrame` è il posto per il lavoro che riguarda il prossimo disegno, perché si esegue una volta per fotogramma, appena prima. L'oscilloscopio lo usa ripianificandosi:

```js title="step0_vanilla/step0_vanilla/script.js"
function drawOscilloscope() {
  requestAnimationFrame(drawOscilloscope); // Schedule next frame
```

La chiamata registra la funzione per il fotogramma *seguente*: l'elenco da eseguire viene preso all'inizio, e ciò che si aggiunge durante il giro aspetta. Un microtask che si riaccoda, invece, viene eseguito nello stesso svuotamento e impedisce al ciclo di andare avanti: la pagina si blocca.

## Il ciclo Model-View-Controller scritto a mano

La tappa 0 organizza lo stato secondo MVC[^mvc]. Il *modello* è un gruppo di variabili:

```js title="step0_vanilla/step0_vanilla/script.js"
var activeStepIndex = 0;
// ...
var selectedSteps = Array(16).fill(false);
```

La *vista* è `render()`, che legge il modello e porta il DOM nello stato corrispondente:

```js title="step0_vanilla/step0_vanilla/script.js"
function renderDot(dot, index) {
  // classList.toggle with boolean: add if true, remove if false
  // Document: "To short the code there is a special notation with toggle"
  dot.classList.toggle('clicked', selectedSteps[index]);
}
```

Il secondo argomento di `toggle` cambia la natura dell'operazione. Senza, `toggle` inverte ciò che trova, e il risultato dipende dalla storia. Con il valore booleano la classe finisce presente o assente a seconda del modello, qualunque fosse prima: la funzione è *idempotente*, e chiamarla dieci volte equivale a chiamarla una. È la proprietà che permette di invocare `render()` senza chiedersi se serva.

Il *controllore* è l'insieme delle funzioni che ricevono qualcosa dall'esterno, cambiano il modello e chiamano la vista. Qui sta la regola ripetuta in tutto il codice: chi modifica il modello chiama `render()`.

Il flusso è a senso unico, dall'evento al modello al DOM. Nessuna funzione chiede al DOM se uno step è acceso. Il guadagno si misura quando arriva una richiesta nuova: salvare il pattern, annullare l'ultima modifica o provare la logica senza browser diventano operazioni su un array. È la stessa idea che React renderà sistematica nel [modulo 09](09-react-render-riconciliazione.md), con una differenza: qui a ricordarsi di chiamare `render()` è il programmatore.

## Quanto costa render()

Il README afferma che `render()` aggiorna tutti gli step anche se ne cambia uno solo. Occorre distinguere fra visitare e modificare.

A ogni chiamata la funzione esegue sei ricerche nel documento e 49 `classList.toggle`: sedici pallini, sedici step, sedici luci, un'icona. Il metodo `toggle(classe, valore)`, però, secondo lo standard DOM scrive l'attributo solo quando la presenza della classe deve cambiare. Un `MutationObserver` lo conferma. Passando da uno step al successivo si registrano sei modifiche: quattro attributi (due step e due luci) e due contenuti di testo, `#icon` e `#step-display`. Chiamando `render()` senza avere cambiato nulla, le modifiche sono due, sempre quei due testi: secondo lo standard, assegnare `textContent` sostituisce il nodo di testo anche quando la stringa è identica.

Il lavoro inutile è quindi di due tipi. Le 45 chiamate a `toggle` che non cambiano niente sono confronti. Le due assegnazioni di testo sono, per lo standard, modifiche vere del DOM. Chrome 161 le salta quando la stringa è identica e nessuno osserva quel nodo, quindi qui è l'osservatore stesso a farle comparire. Un confronto preventivo evita di dipendere da questa scorciatoia.

Quanto tempo richiede? Con 5.000 chiamate consecutive, cambiando `activeStepIndex` a ogni giro, su Chrome 156 e su una macchina Windows 11, la media è stata di 15 microsecondi a chiamata. È il solo JavaScript: stili, layout e disegno avvengono dopo e non sono inclusi. Rispetto ai 16,7 ms di un fotogramma è un millesimo. Il costo cresce in proporzione agli elementi: con 16 canali per 16 passi i soli step diventerebbero 256, e l'ordine di grandezza resterebbe trascurabile a un battito ogni 125 ms.

Il limite di questa vista è dunque altrove. Ogni elemento nuovo richiede una funzione di aggiornamento scritta a mano, e il codice che crea la struttura (la sezione 1 dello script) è separato da quello che la aggiorna. Se il numero di step potesse cambiare, `render()` non saprebbe aggiungerne uno.

## Che cosa correggere nella tappa originale

Il mute perde le modifiche. Il gestore copia il pattern in `selectedStepsBackup`, svuota `selectedSteps` e al ritorno ripristina la copia:

```js title="step0_vanilla/step0_vanilla/script.js"
    selectedStepsBackup = selectedSteps.slice(); // copy array
    selectedSteps = Array(16).fill(false);
  } else {
    // Coming out of mute: restore
    // Document: "selectedSteps = selectedStepsBackup"
    selectedSteps = selectedStepsBackup;
```

Gli step cambiati mentre il mute è attivo finiscono nell'array temporaneo e spariscono (`script.js:444`). Provato nel browser: mute, clic sul secondo step, che si accende, fine del mute, secondo step spento. Il difetto nasce dall'avere due copie della stessa informazione. Il booleano `mute` da solo basta, perché `clock()` lo controlla già prima di suonare (`script.js:348`): togliendo copia e ripristino il pattern resta visibile, si può modificare e non si perde nulla. In più, `clickOnStep` fa sentire l'anteprima senza guardare `mute` (`script.js:416`), quindi a mute attivo un clic suona.

Prima di premere `PLAY` il primo step appare già evidenziato. `activeStepIndex` parte da 0 (`script.js:98`) e `renderStep` (`script.js:140`) non controlla `isPlaying`, a differenza di `renderLight`. Dopo `STOP` l'indice diventa -1 e l'evidenziazione sparisce: la stessa condizione, macchina ferma, ha due aspetti diversi. Partire da -1 elimina la differenza.

La regola "ogni modifica al modello chiama `render()`", enunciata dal README, ha tre eccezioni nel codice. Il gestore dei BPM scrive da sé `#bpm-display` (`script.js:391`), quello di `PLAY` cambia testo e classe del pulsante (`script.js:369` e seguenti), le manopole tengono l'angolo in una variabile locale e lo scrivono direttamente nello stile (`script.js:467`). Un caricamento di pattern che cambiasse `bpm` lascerebbe il numero sbagliato a schermo. Le manopole, inoltre, non controllano alcun parametro del suono: girano e basta.

Il documento, al paragrafo 4.2, annuncia quattro metodi di `classList`; ne descrive tre, uno dei quali in due forme.

## Esperimento guidato

Apri la tappa 0 e la console.

1. Osserva il percorso di un clic. Esegui la riga qui sotto, poi clicca sul pallino di uno step, sul bordo dello stesso step e su un separatore. Cambia il primo elemento dell'elenco, mentre la coda, da `bar` in su, resta la stessa.

```js title="esempio"
document.addEventListener('click', (e) => console.log(e.composedPath().map((n) => n.id || n.className || n.nodeName)), true);
```

2. Verifica l'ordine delle code. Incolla le quattro righe insieme. `sincrono` e `microtask` escono sempre in quest'ordine e per primi; `timer` e `fotogramma` possono scambiarsi, perché dipende da quanto manca al prossimo disegno.

```js title="esempio"
setTimeout(() => console.log('timer'));
requestAnimationFrame(() => console.log('fotogramma'));
Promise.resolve().then(() => console.log('microtask'));
console.log('sincrono');
```

3. Blocca il thread. Avvia la riproduzione, poi esegui le righe seguenti. Il testo "occupato" non compare mai: è stato scritto e sostituito nello stesso task. Luci, oscilloscopio e battiti si fermano per due secondi.

```js title="esempio"
const stato = document.querySelector('#status-text');
stato.textContent = 'occupato';
const fine = performance.now() + 2000;
while (performance.now() < fine);
stato.textContent = 'libero';
```

4. Conta le modifiche. A riproduzione ferma registra un osservatore, chiama `render()` e leggi le registrazioni. Ne trovi due pur non avendo cambiato niente. Ripeti dopo avere eseguito `activeStepIndex = 5` e cerca le classi coinvolte.

```js title="esempio"
const osservatore = new MutationObserver(() => {});
osservatore.observe(document.body, { subtree: true, childList: true, attributes: true });
render();
console.log(osservatore.takeRecords().map((m) => [m.type, m.target.id || m.target.className]));
```

5. Riproduci il difetto del mute: attivalo, accendi due step, disattivalo. Poi, a riproduzione ferma, scrivi in console `selectedSteps[1] = true` senza chiamare `render()`. Lo schermo non cambia: modello e vista divergono finché qualcuno non chiama la vista. Premi `PLAY` e il pallino si accende, perché il gestore chiama `render()`.

## Errori frequenti

Usare `event.target` dove serve `event.currentTarget`. Il codice funziona finché l'elemento non ha figli, e si rompe il giorno in cui qualcuno aggiunge un'icona al bottone.

Chiamare `stopPropagation()` per risolvere un conflitto locale. Chi ascolta più in alto, come la chiusura di un menu al clic esterno, smette di ricevere l'evento e non c'è modo di capirlo guardando il suo codice.

Credere che `setTimeout(f, 0)` significhi "subito". Significa "in un task successivo": prima vengono il codice in corso, tutti i microtask e, forse, un disegno. I timer annidati oltre il quinto livello hanno anche un minimo di 4 ms.

Spezzare un calcolo lungo in microtask sperando di liberare la pagina. I microtask si eseguono tutti prima di qualsiasi disegno. Per cedere il passo serve un nuovo task.

Leggere il DOM per sapere in che stato è l'applicazione. Da quel momento le fonti sono due.

Avanzare con `indice = indice++ % 16`. L'indice resta fermo a 0. L'operatore `++` in coda incrementa la variabile ma restituisce il valore di prima, e l'assegnazione riscrive quel valore sopra l'incremento. Si scrive `(indice + 1) % 16`, come fa `clock()`.

Suonare da tastiera ascoltando `keydown` senza filtrare le ripetizioni. Tenendo premuto un tasto il sistema ripete l'evento, e ogni ripetizione fa ripartire l'attacco. Le ripetizioni hanno `event.repeat` uguale a `true`: si esce subito in quel caso, e si rilascia la nota su `keyup`. L'evento `keypress`, che si incontra ancora negli esempi, è deprecato e non dice quando il tasto viene rilasciato.

Animare chiedendo a `setInterval` un ritardo di 0,01 per andare più veloci. Il ritardo si misura in millisecondi interi, e dopo le prime ripetizioni vale il minimo di 4 ms: 200 scatti in Chrome 156 hanno dato 3,9 ms di media. Sono quattro aggiornamenti per ogni disegno, tre dei quali invisibili. Anche con `requestAnimationFrame`, però, aggiungere una quantità fissa a ogni fotogramma raddoppia la velocità su uno schermo a 120 Hz. La callback riceve l'istante corrente: lo spostamento si calcola moltiplicando la velocità per il tempo trascorso.

## Laboratorio

In `laboratori/02-dispatch-event-loop/` costruisci in miniatura i meccanismi di questo modulo, con oggetti semplici e senza browser: la consegna di un evento in cattura e risalita, con `stopPropagation`; la delega su un contenitore; un event loop con task, microtask e fotogrammi. Le prove controllano i casi limite discussi sopra, come il fotogramma che si ripianifica e il microtask che ne accoda un altro. Dalla cartella `corso/`, in PowerShell:

```powershell
node --test laboratori/02-dispatch-event-loop/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/02-dispatch-event-loop/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

I tre esercizi sono indipendenti. Il modello trascura alcune cose del browser vero: esiste più di una coda di task, e lo svuotamento dei microtask avviene anche fra un ascoltatore e l'altro quando la pila delle chiamate è vuota.

## Domande di verifica

1. Clicchi sul pallino del quarto step. Quanto valgono `event.target` ed `event.currentTarget` in `clickOnStep`, e quanto valgono in un gestore registrato su `#bar`?

<details><summary>Risposta</summary>

`target` è il `.dot` in entrambi i casi, perché l'evento è uno solo e il suo bersaglio non cambia. `currentTarget` è lo step nel primo caso e `#bar` nel secondo.

</details>

2. In quale ordine compaiono le lettere? `setTimeout(() => log('A')); Promise.resolve().then(() => { log('B'); queueMicrotask(() => log('C')); }); log('D');`

<details><summary>Risposta</summary>

D, B, C, A. Prima termina il codice in corso, poi si svuota la coda dei microtask, compreso quello accodato durante lo svuotamento, e solo dopo parte il task del timer.

</details>

3. Un gestore aggiunge la classe `caricamento`, esegue un calcolo di 500 ms e toglie la classe. Perché l'utente non la vede?

<details><summary>Risposta</summary>

Aggiunta e rimozione avvengono nello stesso task e il disegno può avvenire solo dopo. Il browser calcola gli stili quando la classe non c'è più. Bisogna spostare il calcolo in un task successivo a un disegno, oppure in un Web Worker.

</details>

4. Perché `classList.toggle('clicked')`, senza secondo argomento, renderebbe sbagliata `renderDot`?

<details><summary>Risposta</summary>

Il risultato dipenderebbe da quante volte la funzione è stata chiamata. A ogni battito tutti i pallini si invertirebbero, compresi quelli il cui stato non è cambiato. Con il valore booleano il risultato dipende solo dal modello.

</details>

5. Durante la riproduzione, a 120 BPM, quante volte al secondo vengono eseguite `render()` e `drawOscilloscope()` se l'utente non tocca nulla?

<details><summary>Risposta</summary>

`render()` due volte al secondo, una per scatto del timer, che la tappa 0 imposta a 500 ms. `drawOscilloscope()` una volta per fotogramma, quindi 60 volte su uno schermo a 60 Hz. L'oscilloscopio continua a ridisegnarsi anche a riproduzione ferma, perché nulla interrompe il suo ciclo.

</details>

## Limite e passo successivo

Il ciclo evento, modello, vista è completo, e resta un esterno che non abbiamo ancora guardato: `triggerSound`. Il suono non passa dal DOM e non viene calcolato dal thread che esegue `render()`. Il [modulo 03](03-web-audio-sintesi.md) apre quella funzione e spiega come si descrive un colpo di cassa con un grafo di nodi e qualche curva.

## Fonti

- [DOM Standard, dispatch degli eventi e DOMTokenList](https://dom.spec.whatwg.org/)
- [HTML Standard, event loop](https://html.spec.whatwg.org/multipage/webappapis.html)
- [HTML Standard, timer](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html)
- [MDN, Event bubbling](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Event_bubbling)
- [MDN, guida approfondita a microtask e runtime](https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide/In_depth)
- [MDN, Element.closest](https://developer.mozilla.org/en-US/docs/Web/API/Element/closest)
- [MDN, KeyboardEvent.repeat](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/repeat)
- [MDN, evento keypress, deprecato](https://developer.mozilla.org/en-US/docs/Web/API/Element/keypress_event)
- [MDN, requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)

[^mvc]: Model-View-Controller, modello, vista e controllore.
