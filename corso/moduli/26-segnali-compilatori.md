---
titolo: Segnali e compilatori
parte: VI Le tappe ponte
tappa: Ponte D, fra 8 e 9
durata: 130
prerequisiti: [9, 10, 13, 15]
covers-paths:
  - corso/tappe-ponte/d-segnali/src/macchina.svelte.js
  - corso/tappe-ponte/d-segnali/src/App.svelte
  - corso/tappe-ponte/d-segnali/src/Passo.svelte
  - corso/tappe-ponte/d-segnali/vite.config.js
  - corso/tappe-ponte/d-segnali/prova.test.mjs
  - step8_rsc_streaming/step8_rsc_streaming/components/DrumMachineClient.jsx
---

# 26. Segnali e compilatori

React scopre che cosa è cambiato confrontando due descrizioni della pagina. E se il programma lo sapesse già, perché ogni valore ricorda chi lo ha letto?

## Che cosa saprai fare

- Spiegare come un segnale registra i propri lettori senza che nessuno li dichiari.
- Descrivere perché un derivato pigro non mostra mai valori di epoche diverse.
- Leggere il codice prodotto dal compilatore di Svelte e ritrovarci il componente di partenza.
- Contare quante funzioni e quanti nodi si toccano per un gesto, invece di fidarti delle impressioni.
- Riconoscere quando la reattività si è persa, e perché.

## Il problema

Accendere un passo, nella tappa 8, è questa riga:

```jsx title="step8_rsc_streaming/step8_rsc_streaming/components/DrumMachineClient.jsx"
  const toggleStep=useCallback(i=>{setSteps(p=>{const n=[...p];n[i]=!n[i];return n;});Audio.trigger(soundTypes[i]);},[soundTypes]);
```

Il gesto riguarda un indice solo, e il codice lo conosce: è `i`. Quella informazione si perde subito. A React arriva un array nuovo, e la notizia che lo stato di `DrumMachineClient` è cambiato. Per ritrovare la differenza riesegue il componente, ottiene una descrizione completa della macchina e la confronta con la precedente, come abbiamo visto nel [modulo 09](09-react-render-riconciliazione.md).

Ho contato il lavoro: per un clic, due funzioni di componente, 151 descrizioni di elementi, e alla fine una sola classe diversa sulla pagina. Con sedici passi non se ne accorge nessuno, ma il costo segue la grandezza del componente, non quella del cambiamento. I rimedi, `memo`, `useCallback` e lo stato spostato più in basso, si mettono a mano, e ne basta uno sbagliato per annullare gli altri. Nella tappa 5 `StepButton` è avvolto in `memo`, ma riceve un `onClick` nuovo a ogni render: per un clic si rieseguono tutti e sedici.

La strada alternativa è conservare l'informazione. Lo stesso gesto, nel ponte:

```js title="corso/tappe-ponte/d-segnali/src/macchina.svelte.js"
  alternaPasso(indice) {
    this.#risveglia();
    this.passi[indice] = !this.passi[indice];
    if (this.passi[indice]) this.#audio.suona(indice);
  }
```

L'assegnazione raggiunge un punto preciso, e chi lo ha letto lo viene a sapere.

## Un valore che ricorda i suoi lettori

Un *segnale* è un valore con due porte, una per leggere e una per scrivere. Il meccanismo sta in un dettaglio della lettura.

```js title="esempio"
let lettore = null;

function segnale(valore) {
  const lettori = new Set();
  return {
    leggi() { if (lettore) lettori.add(lettore); return valore; },
    scrivi(nuovo) { valore = nuovo; for (const l of [...lettori]) l.esegui(); },
  };
}
```

Prima di eseguire una funzione interessata ai valori, il sistema la mette nella variabile `lettore`. Ogni segnale letto nel frattempo la trova lì e la annota. Alla fine la variabile torna com'era. Funziona perché JavaScript ha un solo filo di esecuzione: mentre una funzione sincrona gira, nessun'altra può leggere. Ciò che si legge dopo un `await`, o dentro un `setTimeout`, non viene invece registrato.

Ne esce un *grafo delle dipendenze*. I segnali sono le sorgenti, i *derivati* sono valori calcolati da altri, gli *effetti* sono i nodi finali, quelli che toccano il mondo. Nessuno dichiara gli archi: sono le letture avvenute davvero.

Qui sta la differenza con l'elenco di `useEffect` del [modulo 10](10-hook-effetti-chiusure.md), che si scrive a mano e si può sbagliare. L'orologio del ponte non elenca niente:

```svelte title="corso/tappe-ponte/d-segnali/src/App.svelte"
  $effect(() => {
    if (!macchina.inRiproduzione) return;
    const orologio = setInterval(() => macchina.avanza(), macchina.intervallo);
    return () => clearInterval(orologio);
  });
```

Da fermo l'effetto legge soltanto `inRiproduzione` ed esce: spostare il cursore del tempo non lo risveglia. In riproduzione legge anche `intervallo`, e un nuovo tempo smonta il timer e ne crea un altro. Le *dipendenze dinamiche* si raccolgono da capo a ogni esecuzione. Invece `avanza` legge `corrente` e `passi`, ma lo fa più tardi, dentro il timer, quando l'effetto è già finito: nessuna registrazione, e l'orologio non si riavvia a ogni passo.

### Derivati pigri, e il caso del diamante

Lo schema di prima ha un difetto. Mettiamo che `doppio` e `triplo` dipendano da `corrente`, e che un effetto legga entrambi. Se la scrittura esegue subito i lettori, uno per uno, l'effetto parte quando `doppio` è nuovo e `triplo` ancora vecchio. Per un istante mostra una coppia mai esistita, poi si corregge e gira una seconda volta. È il *glitch*, e il grafo che lo provoca si chiama diamante per la sua forma.

Il rimedio è dividere il lavoro in due tempi. La scrittura *spinge* un avviso, senza calcolare: i lettori diretti diventano sporchi, quelli più lontani forse sporchi. Il valore si *tira* quando qualcuno lo legge. Un nodo forse sporco interroga prima le proprie fonti e si ricalcola solo se una è cambiata davvero. Così l'effetto, quando finalmente parte, trova per forza valori della stessa epoca.

Due conseguenze. Un derivato che nessuno legge non si calcola: da fermo, `intervallo` resta sporco e basta. E un derivato che si ricalcola con lo stesso risultato ferma la propagazione: chi lo legge non riparte.

### Raggruppare

Il muto cambia due segnali, l'array dei passi e `muta`. Gli effetti non partono a ogni assegnazione: Svelte li accoda e li esegue in una microtask, dopo il codice sincrono, come le callback del [modulo 02](02-eventi-event-loop-mvc.md). Le due scritture producono un solo giro. Ho contato 17 esecuzioni: una per ciascuno dei sedici passi e una per i comandi.

## Che cosa fa il compilatore

Svelte evita di scrivere `leggi()` e `scrivi()` ovunque con le *rune*, parole come `$state` e `$derived` che sembrano funzioni ma non si importano: esistono solo per il compilatore. Nel ponte lo stato è una classe, in un file `.svelte.js` separato dai componenti.

```js title="corso/tappe-ponte/d-segnali/src/macchina.svelte.js"
  passi = $state(motivoIniziale());   // un array $state è un proxy: un segnale per ogni posizione
  corrente = $state(0);
```

Il campo `corrente` diventa un campo privato con un accessore, e la lettura che sembra normale passa dal grafo:

```js title="esempio: macchina.svelte.js compilato da Svelte 5.63.0"
#corrente = $.state(0);

get corrente() {
	return $.get(this.#corrente);
}

set corrente(value) {
	$.set(this.#corrente, value, true);
}
```

Per l'array non basta: `$state` lo avvolge in un `Proxy`, che crea un segnale per ogni posizione letta.

I componenti subiscono una trasformazione più profonda. Questo è un tasto:

```svelte title="corso/tappe-ponte/d-segnali/src/Passo.svelte"
<div
  class={['step', `${colore}-step`, { 'active-step': indice === macchina.corrente }]}
  onclick={() => macchina.alternaPasso(indice)}
>
  <div class={['dot', { clicked: macchina.passi[indice] }]}></div>
</div>
```

E questo è un estratto di ciò che arriva al browser, prima della riduzione dei nomi:

```js title="esempio: Passo.svelte compilato da Svelte 5.63.0"
var root = $.from_html(`<div><div></div></div>`);

export default function Passo($$anchor, $$props) {
	// ...
	var div = root();
	var div_1 = $.only_child(div);

	$.template_effect(() => {
		$.set_class(div, 1, $.clsx([
			'step',
			`${$.get(colore)}-step`,
			{ 'active-step': $$props.indice === $$props.macchina.corrente }
		]));

		$.set_class(div_1, 1, $.clsx(['dot', { clicked: $$props.macchina.passi[$$props.indice] }]));
	});

	$.delegated('click', div, () => $$props.macchina.alternaPasso($$props.indice));
```

La parte fissa è diventata una stringa HTML, che si interpreta una volta e poi si clona. I nodi che possono cambiare hanno una variabile ciascuno. Le espressioni variabili sono finite in un effetto che scrive proprio su quei nodi. Non c'è un albero da confrontare, perché la corrispondenza fra valore e nodo è stata decisa durante la build. La funzione `Passo` gira una volta sola, al montaggio: è un costruttore, non un render.

Il grano non è infinitamente fine. Le due classi condividono un effetto, quindi un clic le ricalcola entrambe; `set_class` si accorge che la prima è uguale e scrive soltanto la seconda.

Compilatore e segnali sono due idee distinte. Svelte 3, nel 2019, aveva solo il primo: decideva le dipendenze leggendo il sorgente, e un'espressione spostata in una funzione d'aiuto poteva sfuggirgli. Svelte 5, dell'ottobre 2024, le scopre durante l'esecuzione e lascia al compilatore la sintassi e l'aggancio ai nodi.

## Contare il lavoro

I conteggi vengono da build di produzione aperte in Chromium senza finestra. Un `MutationObserver` registra le modifiche al documento; un contatore aggiunto durante la build conta le funzioni di componente e le chiamate a `jsx` per React, gli effetti e i derivati eseguiti per Svelte. I componenti delle tappe 5 e 8 girano su React 19.3.1, senza Next.js. Il clic accende il passo 1 a macchina ferma; lo scatto è la media di otto passi della testina.

| Versione | Clic: funzioni | Clic: descrizioni | Clic: modifiche | Scatto: funzioni | Scatto: descrizioni | Scatto: modifiche |
|---|---|---|---|---|---|---|
| Tappa 5 | 18 | 112 | 4 | 20 | 122 | 8 |
| Tappa 8 | 2 | 151 | 4 | 2 | 151 | 8 |
| Tappa 8 con React Compiler 1.0 | 1 | 56 | 1 | 1 | 136 | 5 |
| Ponte D | 1 | 0 | 1 | 34 | 0 | 5 |

Delle quattro modifiche di React al clic, una è la classe del punto; le altre riscrivono `name` e `type` del cursore del tempo con gli stessi valori, e l'utente non vede nulla.

Lo scatto è meno favorevole ai segnali. A ogni passo della testina il ponte esegue 34 funzioni, perché sedici spie e sedici tasti leggono tutti `corrente` per chiedersi se tocca a loro. Sono funzioni minuscole, ma il loro numero cresce con la griglia. Il segnale evita il lavoro solo se il grafo distingue chi è interessato: `passi` ha un segnale per posizione, `corrente` ne ha uno per tutti.

Contare, comunque, non è cronometrare: questi numeri dicono quanto lavoro si fa, non quanto dura.

Sul peso, il JavaScript consegnato dal ponte è di 53.711 byte, 20.842 con gzip al livello 9. Costruendo il solo codice nostro, con Svelte lasciato fuori, se ne contano 8.490, 3.497 compressi; il resto è la libreria. La tappa 5, costruita in una copia, consegna 151.745 byte, 49.019 compressi. Il confronto vale per questa scala: la libreria si paga una volta, il codice generato cresce con i componenti.

## La stessa idea, molti nomi

Knockout, presentato nel luglio 2010, aveva già valori osservabili e valori calcolati che scoprono da soli le proprie dipendenze, anche dinamiche. Vue la usa con `ref` e `computed`, e la sua guida riconosce nei segnali la stessa primitiva; per la pagina conserva però un DOM virtuale, aiutato dal compilatore. Solid, alla versione 1.0 nel giugno 2021 e alla 2.0 nel novembre 2026, unisce segnali e JSX compilato in nodi veri. Preact ha pubblicato i suoi segnali nel settembre 2022: un segnale messo direttamente nel JSX aggiorna il testo senza passare dal confronto. In Angular le interfacce `effect` e `linkedSignal` sono stabili dalla versione 20.

Tante copie della stessa idea hanno portato a una proposta per il linguaggio, TC39 Signals, con `Signal.State`, `Signal.Computed` e un osservatore di basso livello per chi scrive framework. A dicembre 2026 è allo stadio 1, e l'ultimo è il 4: il comitato considera il problema degno di studio. L'elenco ufficiale indica giugno 2024 come ultima presentazione.

Dall'altro lato c'è React Compiler, stabile dal 7 ottobre 2025. Lo scopo è lo stesso, fare meno lavoro senza chiederlo a chi scrive, ma il modello non cambia: il componente resta una funzione che si riesegue, e il compilatore inserisce la memorizzazione che prima si metteva a mano. La tabella lo mostra: le descrizioni per un clic scendono da 151 a 56, non a zero, perché quelle che dipendono da `steps` vanno rifatte e confrontate.

Anche `useSyncExternalStore`, nel [modulo 15](15-motore-audio-store-esterno.md), iscrive un componente a una parte dello stato. Lì la parte la sceglie chi scrive il selettore; qui la rivela la lettura.

Il costo dei segnali è doppio. C'è un linguaggio in più: `.svelte` e `.svelte.js` non sono JavaScript, e per eseguirli servono compilatore, estensione dell'editor e strumenti che li capiscano. Le prove del ponte lo mostrano: Node non conosce le rune, e un gancio di caricamento deve passare il file a `compileModule`. E c'è un grafo da tenere a mente. In React, quando un valore è sbagliato, si rilegge la funzione dall'alto; qui bisogna chiedersi chi ha letto che cosa, e quando.

## Esperimento guidato

Copia `tappe-ponte/d-segnali` in un'altra cartella, poi `npm install` e `npm run dev`.

1. Nella console del browser esegui `new MutationObserver((l) => console.log(l.length, l.map((r) => r.target.className))).observe(document.body, { subtree: true, attributes: true, childList: true, characterData: true })`. Accendi un passo, poi un altro. Al primo clic le modifiche sono tre, perché si sveglia anche l'audio e cambiano la sua spia e il testo di stato; dal secondo ne resta una, sul punto.
2. Premi PLAY e osserva: cinque modifiche a scatto, cioè due spie, due tasti e il contatore.
3. In `Passo.svelte` aggiungi `const { corrente } = macchina;` e confronta `indice` con `corrente`. La testina resta sul primo tasto, perché il valore è stato copiato al montaggio. Il compilatore avvisa con `state_referenced_locally`.
4. Ripristina e fai lo stesso con `const { passi } = macchina;`, usando `passi[indice]`. I clic funzionano: hai copiato il riferimento al proxy, e le sue posizioni sono ancora segnali. Ora premi il muto. I punti restano accesi, e da lì in poi i clic non si vedono più, perché il muto sostituisce l'array e i tasti guardano quello vecchio.
5. Ripristina. Nell'effetto dell'orologio aggiungi `void macchina.corrente; console.log('orologio');` prima di `setInterval`. In riproduzione il timer rinasce a ogni passo: suona quasi uguale, ma una lettura superflua ha cambiato il grafo.
6. Lancia `npm run prove` e leggi la prova che conta i risvegli: dopo un clic, un osservatore su sedici.

## Errori frequenti

- Destrutturare lo stato. La reattività sta nell'accesso alla proprietà, non nel valore; `const { bpm } = macchina` legge una volta e copia un numero. Si passa l'oggetto, oppure si avvolge la lettura in un `$derived`.
- Usare un effetto per calcolare un valore da un altro. Il risultato arriva in ritardo di un giro e si rischiano cicli: è il mestiere di un derivato.
- Percorrere l'array di stato quando interessa una posizione. Scrivendo `{#each macchina.passi as acceso}` è il ciclo stesso a leggere tutte le posizioni: al clic si rieseguono due funzioni invece di una, e la prima ripassa l'intera lista. Il ponte percorre la costante `STRUMENTI` e lascia che ogni tasto legga il suo.

## Laboratorio

Scriverai un sistema di segnali: segnale, effetto con dipendenze dinamiche e pulizia, derivato pigro e memorizzato, raggruppamento, e il diamante senza valori incoerenti.

Da `corso/`, in PowerShell:

```powershell
node --test laboratori/26-mini-segnali/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/26-mini-segnali/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Parti dai primi due esercizi con lo schema di questo modulo. Quando arrivi ai derivati ti servirà lo stato intermedio, forse sporco: senza, o ricalcoli troppo o mostri un valore vecchio.

## Domande di verifica

1. Come fa un segnale a sapere chi lo sta leggendo, se la lettura non riceve argomenti?

<details><summary>Risposta</summary>

Prima di eseguire un derivato o un effetto, il sistema lo scrive in una variabile condivisa. La lettura la consulta e annota quel nodo fra i propri lettori. Regge perché l'esecuzione sincrona non si interrompe; dopo un `await` la variabile non indica più quel nodo.

</details>

2. Perché la scrittura non ricalcola subito i derivati?

<details><summary>Risposta</summary>

In un diamante un lettore vedrebbe un ramo nuovo e uno vecchio, e girerebbe più volte. Calcolare alla lettura garantisce valori della stessa epoca ed evita il lavoro per ciò che nessuno legge.

</details>

3. Un clic nel ponte esegue una funzione, uno scatto trentaquattro. Da dove viene la differenza?

<details><summary>Risposta</summary>

Ogni tasto legge la propria posizione di `passi`, che ha un segnale tutto suo. `corrente` è un segnale solo, letto da sedici spie e sedici tasti: sono 32 effetti, più il derivato del contatore e l'effetto che ne scrive il testo.

</details>

4. In che cosa React Compiler e Svelte arrivano allo stesso scopo per vie diverse?

<details><summary>Risposta</summary>

Il primo conserva il modello del render: il componente si riesegue, e le parti con ingressi immutati vengono riusate prima del confronto. Il secondo esegue il componente una volta e lascia attivi soltanto piccoli effetti legati ai nodi, senza descrizioni da confrontare.

</details>

5. Perché `const { passi } = macchina` funziona fino al muto e poi si rompe?

<details><summary>Risposta</summary>

La destrutturazione legge una volta il segnale che contiene l'array e ne copia il riferimento. Il proxy copiato resta reattivo nelle sue posizioni, quindi i clic si vedono. Il muto assegna un array nuovo al segnale esterno, che il componente non legge più.

</details>

## Limite e passo successivo

L'orologio è ancora un `setInterval` legato alla vista, impreciso come nella tappa 0; i due stati, quello dell'utente e quello dell'audio, vivono nella stessa classe; le modifiche sono assegnazioni, comode da scrivere ma prive di una storia da annullare.

Nel 2026 i segnali si incontrano in Angular, Vue, Solid, Svelte e Preact. La tappa 9 sceglie comunque React. A mio giudizio è una scelta di ecosistema più che di meccanismo, e per una griglia di questa misura entrambe le strade bastano. Il modulo [14](14-typescript-dominio-reducer.md) riparte da qui: tipi, e un riduttore al posto delle assegnazioni.

## Fonti

- [Svelte, $state](https://svelte.dev/docs/svelte/$state), [$derived](https://svelte.dev/docs/svelte/$derived), [$effect](https://svelte.dev/docs/svelte/$effect)
- [Svelte 3: Rethinking reactivity](https://svelte.dev/blog/svelte-3-rethinking-reactivity), 22 aprile 2019
- [Svelte, Introducing runes](https://svelte.dev/blog/runes), 20 settembre 2023
- [Svelte 5 is alive](https://svelte.dev/blog/svelte-5-is-alive), 22 ottobre 2024
- [React Compiler v1.0](https://react.dev/blog/2025/10/07/react-compiler-1) e [introduzione](https://react.dev/learn/react-compiler/introduction)
- [TC39, proposta Signals](https://github.com/tc39/proposal-signals) ed [elenco delle proposte allo stadio 1](https://github.com/tc39/proposals/blob/main/stage-1-proposals.md)
- [Steve Sanderson, Introducing Knockout](http://blog.stevensanderson.com/2010/07/05/introducing-knockout-a-ui-library-for-javascript/), 5 luglio 2010
- [Knockout, How dependency tracking works](https://knockoutjs.com/documentation/computed-dependency-tracking.html)
- [Vue, Reactivity in Depth](https://vuejs.org/guide/extras/reactivity-in-depth)
- [Solid 1.0.0](https://github.com/solidjs/solid/releases/tag/v1.0.0) e [Solid 2.0](https://www.solidjs.com/blog/solid-2-0-the-long-hold/)
- [Preact, Introducing Signals](https://preactjs.com/blog/introducing-signals/), 6 settembre 2022
- [Angular, Signals](https://angular.dev/guide/signals) e [effect](https://angular.dev/api/core/effect)
- [MDN, MutationObserver](https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver)
