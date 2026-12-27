---
titolo: Il motore audio come store esterno
parte: IV Progetto contemporaneo
tappa: 9
durata: 140
prerequisiti: [3, 4, 9, 10, 14]
covers-paths:
  - step9_react_vite_ts/src/audio/motore.ts
  - step9_react_vite_ts/src/audio/pianificatore.ts
  - step9_react_vite_ts/src/audio/sintesi.ts
  - step9_react_vite_ts/src/ganci/useRiproduzione.ts
  - step9_react_vite_ts/src/ui/App.tsx
  - step9_react_vite_ts/src/main.tsx
---

# 15. Il motore audio come store esterno

React ridisegna quando cambia uno stato, l'audio suona secondo un orologio suo. Dove si mette il confine fra i due, e come fa un componente a leggere qualcosa che cambia senza di lui?

## Che cosa saprai fare

- Decidere quali parti di un'applicazione non appartengono all'albero dei componenti.
- Rispettare il contratto di `useSyncExternalStore`: iscrizione, istantanea stabile, confronto con `Object.is`.
- Dividere un motore in una parte pura che calcola e un guscio sottile che agisce.
- Mostrare un evento audio quando si sente, e non quando viene programmato.
- Riconoscere una gara fra operazioni asincrone e chiuderla ricontrollando dopo ogni attesa.

## Il problema

Nella tappa 5 il sequencer è un custom hook. Il suo scatto fa due mestieri:

```js title="step5_react_csr/step5_react_csr/src/hooks/useSequencer.js"
    const tick = () => {
      setActiveIndex(prev => {
        const next = (prev + 1) % STEP_COUNT;
        const { steps: s, muted: m, soundTypes: st } = stateRef.current;
        if (!m && s[next]) {
          Audio.trigger(st[next]);
        }
        return next;
      });
    };
```

Il suono parte dentro una funzione di aggiornamento, che React si riserva di chiamare più di una volta. Ma anche spostandolo fuori resterebbe il problema di fondo: il tempo della musica è un `useState`. Per sapere a che punto siamo bisogna passare da React, e React decide lui quando eseguire gli aggiornamenti. Inoltre lo stato vive in `App`, quindi ogni scatto richiama la funzione del componente radice.

Chiediamoci di chi sono i dati. Il ritmo è dell'utente: cambia con i suoi gesti, si annulla, si salva. Il passo corrente appartiene alla scheda audio, che avanza anche se nessuno guarda. Sono due sorgenti di verità diverse, e il [modulo 14](14-typescript-dominio-reducer.md) si è occupato della prima. Qui costruiamo la seconda.

## Un motore che non conosce React

`MotoreAudio` è una classe normale. Non importa nulla da `react` e nasce fuori dall'albero:

```ts title="step9_react_vite_ts/src/main.tsx"
const brano = caricaBrano() ?? BRANO_INIZIALE;
const motore = new MotoreAudio(brano);

createRoot(radice).render(
  <StrictMode>
    <App motore={motore} branoIniziale={brano} />
  </StrictMode>,
);
```

Creato dentro un componente, il motore ne seguirebbe la sorte: rinascerebbe a ogni smontaggio, e in sviluppo `StrictMode` lo costruirebbe due volte. Un `AudioContext` è una risorsa costosa, che va aperta una volta sola e in risposta a un gesto. Il costruttore, infatti, non lo apre: riceve una funzione che lo creerà alla prima richiesta.

```ts title="step9_react_vite_ts/src/audio/motore.ts"
  constructor(brano: Brano, creaContesto: () => AudioContext = () => new AudioContext()) {
    this.#brano = brano;
    this.#creaContesto = creaContesto;
  }
```

Il secondo parametro ha un valore predefinito che in produzione nessuno cambia. Serve alle prove, che passano un contesto finto. Si chiama *iniezione della dipendenza*, ed è lo stesso principio di `define` nel [modulo 06](06-amd-dipendenze-dichiarate.md): chi usa una cosa dichiara di averne bisogno, qualcun altro la fornisce.

La classe ha due proprietà che gli appunti di programmazione a oggetti presentano fra i pilastri. L'*incapsulamento* è garantito dal linguaggio: i campi con `#` non si leggono né si scrivono da fuori, e fanno ciò che nel [modulo 05](05-closure-module-pattern.md) faceva una closure. Il *polimorfismo* qui non passa dall'ereditarietà: a runtime l'interfaccia grafica funziona con qualunque oggetto che abbia quei metodi, e infatti le prove le consegnano un motore finto che non estende nulla. Il compilatore è più severo: una classe con campi `#` non è sostituibile da un oggetto con la stessa forma, e la prova deve forzare il tipo.

La comunicazione va in due direzioni. Da React al motore c'è un effetto, `motore.aggiorna(brano)`, che consegna il brano nuovo dopo ogni modifica. È un uso proprio di `useEffect`: tenere allineato un sistema esterno. Dal motore a React serve invece un meccanismo di notifica.

## Il contratto di useSyncExternalStore

React può leggere una sorgente esterna se gli si danno due funzioni. La prima registra un ascoltatore e restituisce come toglierlo. La seconda restituisce il valore corrente.

```ts title="step9_react_vite_ts/src/audio/motore.ts"
  /* Proprietà freccia: l'identità è stabile e `this` resta legato quando React le chiama da sole. */
  iscrivi = (ascoltatore: () => void): (() => void) => {
    this.#ascoltatori.add(ascoltatore);
    return () => this.#ascoltatori.delete(ascoltatore);
  };

  istantanea = (): Istantanea => this.#istantanea;
```

L'ascoltatore non riceve niente. È un avviso, "qualcosa è cambiato", dopo il quale React richiama `istantanea`, confronta il risultato con quello precedente tramite `Object.is` e ridisegna solo se è diverso.

Da qui discendono due obblighi.

L'istantanea dev'essere *stabile*: senza cambiamenti, due letture restituiscono lo stesso oggetto. React la rilegge anche dopo il render, per accorgersi di un cambiamento avvenuto nel frattempo. Una funzione che restituisse ogni volta `{ ...stato }` sembrerebbe sempre cambiata, e il componente entrerebbe in un ciclo fino all'errore sulla profondità massima degli aggiornamenti.

L'istantanea dev'essere *immutabile*. Se il motore scrivesse sul proprio oggetto, il riferimento resterebbe uguale e React concluderebbe che non è successo niente. È la condivisione strutturale del modulo precedente vista dall'altro lato: chi pubblica sostituisce, non modifica.

```ts title="step9_react_vite_ts/src/audio/motore.ts"
  #pubblica(nuova: Istantanea): void {
    if (nuova.inRiproduzione === this.#istantanea.inRiproduzione && nuova.passo === this.#istantanea.passo) return;
    this.#istantanea = nuova;
    for (const ascoltatore of this.#ascoltatori) ascoltatore();
  }
```

Anche `iscrivi` deve avere un'identità stabile. Se fosse una funzione nuova a ogni render, React si disiscriverebbe e iscriverebbe ogni volta. Le due proprietà freccia risolvono entrambe le questioni, l'identità e il `this`.

### Leggere poco

```ts title="step9_react_vite_ts/src/ganci/useRiproduzione.ts"
export const useInRiproduzione = (motore: MotoreAudio): boolean =>
  useSyncExternalStore(motore.iscrivi, () => motore.istantanea().inRiproduzione);

export const usePassoCorrente = (motore: MotoreAudio): number =>
  useSyncExternalStore(motore.iscrivi, () => motore.istantanea().passo);
```

Tutti e due gli hook vengono avvisati a ogni passo. Il primo estrae un booleano, che durante la riproduzione resta `true`: `Object.is(true, true)` ferma tutto lì, e `App` non si ridisegna. Il secondo cambia davvero, ed è usato da un solo componente, `Testina`. La granularità dei render è decisa da ciò che si seleziona.

Estrarre un primitivo mette anche al riparo dall'istantanea instabile, perché i numeri si confrontano per valore. Chi vuole selezionare un oggetto, per esempio `{ battito, attivo }`, deve ricordare l'ultimo risultato e restituirlo quando il nuovo è equivalente. È il secondo esercizio del laboratorio.

Perché non un `useEffect` che si iscrive e chiama `useState`? Funziona quasi sempre. L'effetto però parte dopo il render, e ciò che accade nell'intervallo si perde se non lo si rilegge a mano. Inoltre, quando React esegue un render interrompibile, due componenti potrebbero leggere la sorgente in momenti diversi e mostrare valori incoerenti, il fenomeno detto *tearing*. `useSyncExternalStore` rende sincroni gli aggiornamenti proprio per impedirlo. Ne segue un costo: un aggiornamento dello store non può essere trattato come una transizione a bassa priorità.

## Calcolare e agire

Il [modulo 04](04-il-tempo-musicale.md) ha costruito il pianificatore come funzione pura del tempo. Qui la vediamo nel suo posto definitivo:

```ts title="step9_react_vite_ts/src/audio/motore.ts"
  #sveglia = (): void => {
    if (!this.#ctx || !this.#uscita) return;
    const adesso = this.#ctx.currentTime;
    const esito = pianifica(this.#brano, this.#cursore, adesso, adesso + ANTICIPO_S);
    this.#cursore = esito.cursore;
    for (const { passo, tempo, colpi } of esito.passi) {
      this.#inAttesa.push({ passo, tempo });
      for (const colpo of colpi) SINTESI[colpo.voce](this.#ctx, this.#uscita, colpo.tempo, colpo.guadagno);
    }
  };
```

`pianifica` riceve quattro valori e ne restituisce due. Che cosa suonare, quando, con quale guadagno e da dove ripartire si decide lì, e si prova passando numeri. Il guscio legge l'orologio, conserva il cursore e tocca i nodi audio. Ha poche decisioni proprie, ed è un bene, perché è la parte difficile da provare.

Il timer si sveglia ogni 25 ms e guarda 120 ms avanti, quindi assorbe ritardi fino a 95 ms. Il prezzo è quello già noto: i passi programmati suonano com'erano, e una modifica si sente al più tardi dopo 120 ms, più l'eventuale swing.

### L'occhio segue l'orecchio

Un passo viene programmato fino a 120 ms prima di suonare. Se la testina si spostasse in quel momento correrebbe avanti rispetto al suono. Perciò `#sveglia` mette i passi in una coda, e un ciclo di `requestAnimationFrame` li toglie quando il loro istante arriva davvero.

```ts title="step9_react_vite_ts/src/audio/motore.ts"
    const udibile = this.#ctx.currentTime - (this.#ctx.outputLatency || 0);
    let passo = this.#istantanea.passo;
    // Al ritorno da una scheda in secondo piano i passi arretrati sono migliaia: si tolgono in blocco.
    let raggiunti = 0;
    for (const attesa of this.#inAttesa) {
      if (attesa.tempo > udibile) break;
      passo = attesa.passo;
      raggiunti++;
    }
    this.#inAttesa.splice(0, raggiunti);
    if (passo !== this.#istantanea.passo) this.#pubblica({ inRiproduzione: true, passo });
```

`outputLatency` stima il tempo che il suono impiega dal contesto alle casse. Con cuffie senza fili può valere centinaia di millisecondi, abbastanza da vedere la testina in anticipo. Il ripiego `|| 0` copre i browser che non lo espongono.

La coda disaccoppia due ritmi. Il timer lavora anche con la scheda in secondo piano, mentre `requestAnimationFrame` lì si ferma. Dopo un'ora a 120 BPM gli elementi in attesa sono 28.800. La prima stesura li toglieva uno per volta con `shift()`, che su un array lungo può dover spostare tutti gli altri; contarli e rimuoverli in una sola operazione costa una passata. Si pubblica soltanto l'ultimo: ridisegnare migliaia di posizioni già superate non servirebbe a nessuno.

## La gara fra Avvia e Ferma

`resume()` restituisce una promessa. Finché non si risolve la pagina resta viva e l'utente può premere altri bottoni.

```ts title="step9_react_vite_ts/src/audio/motore.ts"
  async avvia(): Promise<void> {
    if (this.#istantanea.inRiproduzione) return;
    this.#pubblica({ inRiproduzione: true, passo: -1 });
    try {
      const { ctx } = this.#prepara();
      if (ctx.state !== 'running') await ctx.resume();
      // Durante l'attesa l'utente può aver già premuto Ferma, o Ferma e di nuovo Avvia.
      if (!this.#istantanea.inRiproduzione || this.#timer !== null) return;
```

Lo stato viene pubblicato prima dell'attesa, così il bottone risponde subito. Dopo l'`await`, però, tutto ciò che si sapeva prima va riverificato. Le due metà del controllo coprono due storie diverse:

| Sequenza durante l'attesa | `inRiproduzione` al risveglio | `#timer` | Senza il controllo |
|---|---|---|---|
| Avvia, Ferma | falso | nullo | la musica parte da sola dopo Ferma |
| Avvia, Ferma, Avvia: primo a risvegliarsi | vero | nullo | parte, ed è giusto |
| Avvia, Ferma, Avvia: secondo a risvegliarsi | vero | già attivo | due timer, uno dei quali non si fermerà più |

La terza riga è la più insidiosa. Il secondo `setInterval` sovrascriverebbe il riferimento al primo, e Ferma ne cancellerebbe uno solo. Il [modulo 17](17-prove-misure-prestazioni.md) racconta come la prima versione delle prove non si accorgesse della mancanza di quel pezzo di condizione.

La regola generale è breve: dopo ogni `await` il mondo può essere cambiato. O si ricontrolla lo stato, come qui, o si contrassegna ogni tentativo e si verifica di essere ancora quello corrente, come chiede il laboratorio.

### Perché Ferma cambia l'uscita

Fermare il timer non basta. Fino a 120 ms di colpi sono già stati consegnati al contesto, che li suonerà comunque. Si potrebbero ricordare tutti i nodi sorgente e chiamare `stop()` su ognuno; il motore preferisce chiudere il rubinetto comune, il `GainNode` da cui passano tutti.

```ts title="step9_react_vite_ts/src/audio/motore.ts"
    // I colpi già consegnati al contesto suonerebbero ancora: si abbassa in fretta la loro uscita e la
    // si sostituisce. Riaprire la stessa, con Avvia o con un ascolto, li farebbe sentire in ritardo.
    if (this.#ctx && this.#uscita && this.#compressore) {
      this.#uscita.gain.setTargetAtTime(0, this.#ctx.currentTime, 0.01);
      this.#uscita = this.#ctx.createGain();
      this.#uscita.connect(this.#compressore);
    }
```

`setTargetAtTime` con costante di tempo 0,01 è una discesa esponenziale: dopo 50 ms resta meno dell'1% dell'ampiezza. Portare il guadagno a zero di colpo produrrebbe una discontinuità nel segnale, cioè un clic.

La sostituzione corregge un difetto vero, trovato in revisione. All'inizio il motore teneva un'uscita sola, e Avvia o l'ascolto di un passo la riportavano a 1. Se lo facevano entro 120 ms da Ferma, i colpi rimasti in calendario tornavano udibili attraverso il rubinetto riaperto. Una misura con `OfflineAudioContext`, che esegue il grafo e restituisce i campioni, dava su quei colpi un picco di 0,85. Con l'uscita sostituita il picco è 0. Il nodo vecchio resta collegato e muto finché le sue sorgenti finiscono, poi nessuno lo usa più.

Anche `prova`, l'ascolto singolo, ha un'attesa in mezzo. Per questo legge l'uscita dopo `resume()` e non prima: quella letta prima potrebbe essere già stata scartata.

## StrictMode come collaudo

In sviluppo `StrictMode`, al montaggio, esegue ogni effetto, la sua pulizia e di nuovo l'effetto, per scoprire le pulizie mancanti. Lo stato dei componenti non si perde. `App` contiene questa riga:

```tsx title="step9_react_vite_ts/src/ui/App.tsx"
  useEffect(() => motore.ferma, [motore]);
```

L'effetto non fa nulla al montaggio e restituisce `ferma` come pulizia. In questo giro in più `ferma` viene chiamata su un motore mai partito: il contesto non esiste, l'istantanea è già quella di riposo, `#pubblica` non avvisa nessuno. Chiamarla più volte, o prima di Avvia, è innocuo: una proprietà del genere si dice *idempotenza*. React chiede meno, cioè che la pulizia annulli il proprio effetto; qui serve di più, perché `ferma` è anche il gestore del bottone e il ripiego di `avvia` in caso di errore.

## Esperimento guidato

Su una copia della tappa 9, con `npm run dev`.

1. In `motore.ts` cambia `istantanea` in `() => ({ ...this.#istantanea })` e ricarica. L'applicazione continua a funzionare, perché i due hook estraggono primitivi. Ora fai restituire a `useInRiproduzione` l'oggetto intero, togliendo `.inRiproduzione`: nella console compare l'avviso che il risultato di `getSnapshot` va memorizzato, seguito dall'errore sulla profondità degli aggiornamenti. Ripristina entrambi.
2. Metti `ANTICIPO_S` a 1. Avvia, poi accendi e spegni un passo vicino alla testina: la modifica arriva in ritardo. La testina invece resta a tempo, grazie alla coda.
3. Nello stesso stato, in `#sveglia` pubblica il passo appena programmato aggiungendo `this.#pubblica({ inRiproduzione: true, passo })` nel ciclo. La testina ora salta avanti e indietro, fra il passo che si sente e quello programmato per un secondo dopo: a 120 BPM distano otto passi. Ripristina tutto.
4. Simula un risveglio lento: in `avvia` sostituisci l'intera riga `if (ctx.state !== 'running') await ctx.resume();` con `await new Promise((f) => setTimeout(f, 2000)).then(() => ctx.resume());` e cancella la riga del controllo successiva. La condizione va tolta perché in Chromium un contesto creato dopo un gesto nasce già `running`, e l'attesa verrebbe saltata. Premi Avvia e subito Ferma, poi aspetta due secondi. La musica parte da sola. Rimetti il controllo e riprova.
5. Togli da `ferma` le tre righe che abbassano e sostituiscono l'uscita, con `ANTICIPO_S` ancora a 1. Premi Ferma e conta quanto dura la coda.

## Errori frequenti

Tenere lo stato audio in `useState` "così si vede". Ciò che si vede è una proiezione: basta pubblicarla.

Mettere il motore in un `useMemo`. La documentazione lo descrive come un'ottimizzazione, non come una garanzia: React può buttare via il valore e ricalcolarlo, e con esso il contesto audio.

Restituire dall'istantanea un array filtrato o un oggetto nuovo. Il ciclo infinito è il caso fortunato, perché si vede.

Lanciare effetti dentro il selettore. Viene chiamato a ogni render e a ogni avviso, quante volte React ritiene opportuno.

Ricontrollare prima dell'`await` invece che dopo. Il controllo prima dice com'era il mondo quando la domanda è partita.

## Laboratorio

`laboratori/15-store-esterno/` ha tre esercizi: uno store con istantanea stabile e iscrizioni indipendenti, un selettore che ricorda l'ultimo risultato, un interruttore che resiste a tutte le gare della tabella, errori compresi. Le prove usano un piccolo osservatore che imita React: rilegge l'istantanea due volte e protesta se cambia da sola. Dalla cartella `corso/`, in PowerShell:

```powershell
node --test laboratori/15-store-esterno/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/15-store-esterno/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Nel primo esercizio attenzione a un dettaglio: un `Set` di funzioni fonde due iscrizioni della stessa funzione. Il motore della tappa 9 può permetterselo, perché React registra una funzione distinta per ogni hook. Uno store generico no.

## Domande di verifica

1. Perché l'istantanea è un oggetto sostituito e non un oggetto aggiornato?

<details><summary>Risposta</summary>

Perché React decide confrontando riferimenti. Se l'oggetto viene modificato sul posto il riferimento non cambia e il ridisegno non avviene. Se ne nasce uno nuovo a ogni lettura, invece, sembra sempre cambiato.

</details>

2. Durante la riproduzione, quante volte viene valutato il selettore di `useInRiproduzione` e quante volte si ridisegna `App`?

<details><summary>Risposta</summary>

Il selettore viene valutato almeno a ogni avviso, quindi a ogni passo. `App` si ridisegna solo quando il booleano cambia: all'avvio e alla fine.

</details>

3. Perché la seconda metà del controllo, `this.#timer !== null`, non è coperta dalla prima?

<details><summary>Risposta</summary>

Con Avvia, Ferma, Avvia lo stato è di nuovo "in riproduzione" quando tornano entrambe le attese. La prima condizione è vera per tutte e due. Solo l'esistenza del timer dice alla seconda che qualcuno ha già fatto partire il motore.

</details>

4. Che cosa accadrebbe se `ferma` portasse il guadagno a zero e `avvia` lo riportasse a uno sullo stesso nodo?

<details><summary>Risposta</summary>

Riavviando entro 120 ms si sentirebbero anche i colpi della riproduzione precedente ancora programmati, sovrapposti al nuovo inizio. Per questo ogni Ferma scarta il nodo e ne crea uno.

</details>

5. La testina deve usare `currentTime` o `currentTime - outputLatency`?

<details><summary>Risposta</summary>

Il secondo. `currentTime` dice quale istante il contesto sta producendo, mentre ciò che arriva all'orecchio in quel momento è stato prodotto `outputLatency` secondi prima.

</details>

## Limite e passo successivo

Il motore è separato, ma ha ancora un punto debole: il timer sta sul thread principale. Un blocco più lungo di 95 ms fa saltare dei passi, e in secondo piano i browser possono diradare i risvegli. Spostare la pianificazione su un altro thread, in un AudioWorklet che esegue codice nostro dentro il motore audio, è uno degli incrementi del progetto finale. Per ora ci occupiamo di chi l'applicazione la usa: come la vede, come la comanda senza mouse e come la sente descrivere. È il [modulo 16](16-design-system-accessibilita.md).

## Fonti

- [React, useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)
- [React, sincronizzare con gli effetti](https://react.dev/learn/synchronizing-with-effects)
- [React, StrictMode](https://react.dev/reference/react/StrictMode)
- [React, useMemo](https://react.dev/reference/react/useMemo)
- [W3C, Web Audio API](https://www.w3.org/TR/webaudio-1.0/)
- [MDN, AudioContext.outputLatency](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency)
- [MDN, AudioParam.setTargetAtTime](https://developer.mozilla.org/en-US/docs/Web/API/AudioParam/setTargetAtTime)
- [MDN, OfflineAudioContext](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext)
