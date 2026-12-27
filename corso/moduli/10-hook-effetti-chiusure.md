---
titolo: Hook, effetti e chiusure
parte: III React e rendering
tappa: 5
durata: 130
prerequisiti: [2, 3, 5, 9]
covers-paths:
  - step5_react_csr/step5_react_csr/src/hooks/useSequencer.js
  - step5_react_csr/step5_react_csr/src/hooks/useOscilloscope.js
  - step5_react_csr/step5_react_csr/src/main.jsx
  - step5_react_csr/step5_react_csr/src/audio.js
---

# 10. Hook, effetti e chiusure

Un componente è una funzione, e una funzione dimentica le sue variabili quando ritorna. Come fa allora a ricordare il pattern, tenere vivo un timer e fermarlo al momento giusto? Questo modulo ricostruisce il meccanismo degli hook, spiega perché le closure del modulo 5 qui diventano una trappola, e usa StrictMode per portare allo scoperto due difetti di `useSequencer`.

## Che cosa saprai fare

- Spiegare le regole degli hook a partire da come React li conserva.
- Riconoscere una chiusura stantia e scegliere fra aggiornatore, dipendenza e ref.
- Scrivere un effetto con una pulizia simmetrica e dipendenze complete.
- Prevedere che cosa StrictMode esegue due volte, e usare il sintomo per trovare il difetto.
- Decidere quando un effetto non serve.

## Il problema

Il sequencer unisce due mondi. Da una parte c'è la descrizione: passi accesi, BPM, pulsante premuto. Dall'altra ci sono cose che vivono nel tempo e fuori da React: un `setInterval`, un `AudioContext`, un canvas ridisegnato a ogni fotogramma.

Il render deve essere puro, perché React può ripeterlo o scartarlo. Avviare un timer nel corpo del componente ne creerebbe uno a ogni render. Serve quindi un posto dove conservare i valori fra un render e l'altro, e un posto dove agire sul mondo esterno dopo che il render è andato a buon fine. Gli hook offrono entrambi.

## Gli hook sono una lista ordinata

`useState(0)` non riceve un nome. React non sa se lo stato si chiama `bpm` o `muted`: sa solo che, in questa istanza, è la sesta chiamata a un hook. Il modello mentale è una lista di celle appartenente all'istanza, con un cursore che riparte da zero a ogni render.

Seguiamo le prime chiamate di `useSequencer` in due render.

| Chiamata | Cella | Primo render | Dopo `setBpm(90)` |
|---|---|---|---|
| `useState(() => ...)` | 0 | crea il pattern demo | legge `steps` |
| `useState(initSounds)` | 1 | crea i suoni | legge `soundTypes` |
| `useState(-1)` | 2 | -1 | legge `activeIndex` |
| `useState(false)` | 3 | false | legge `playing` |
| `useState(false)` | 4 | false | legge `muted` |
| `useState(DEFAULT_BPM)` | 5 | 120 | smaltisce la coda, dà 90 |

Al secondo render gli argomenti iniziali vengono ignorati: le celle esistono già. Se una chiamata stesse dentro un `if` e in un render mancasse, tutte le celle successive scalerebbero di un posto e `bpm` riceverebbe il valore di `muted`. Da qui la regola: gli hook si chiamano al livello più esterno, sempre nello stesso ordine. Senza quest'ordine React non saprebbe associare le celle alle chiamate.

Un *custom hook* come `useSequencer` non crea un'istanza propria. È una funzione ordinaria, e le sue celle finiscono nella lista del componente che la chiama. Due componenti che la usano hanno due liste e quindi due pattern indipendenti. Il codice è condiviso, lo stato no.

C'è un'eccezione che la tappa contiene ma non dichiara. `audio.js` esporta un singolo `AudioEngine`: due drum machine sulla stessa pagina avrebbero pattern separati e un solo motore, quindi lo stesso oscilloscopio. Il README, che le definisce indipendenti, vale per lo stato e non per l'audio.

## Ogni render ha le sue variabili

`const [bpm, setBpm] = useState(120)` dichiara una costante. Il render successivo non la modifica: è una nuova chiamata della funzione, con una nuova costante. Ogni render è una fotografia, e le funzioni create al suo interno catturano quella fotografia.

```js title="esempio"
const [n, setN] = useState(0);

function triplo() {
  setN(n + 1);
  setN(n + 1);
  setN(n + 1);
}
```

Dopo un click `n` vale 1. Le tre righe chiedono la stessa cosa: "imposta a 0 + 1". Con un *aggiornatore*, `setN(v => v + 1)`, si accodano invece tre istruzioni, e React le applica una dopo l'altra al valore più recente: 3.

Una *chiusura stantia* nasce quando una funzione sopravvive al render che l'ha creata. Il caso classico è il timer:

```js title="esempio"
useEffect(() => {
  const id = setInterval(() => {
    if (!muted && steps[prossimo]) suona();
  }, 500);
  return () => clearInterval(id);
}, []);
```

L'effetto parte una volta, e la funzione passata a `setInterval` vede per sempre `muted` e `steps` del primo render. Premere mute non ha effetto sul suono. Vale la regola del modulo 5: una closure cattura le variabili dell'ambiente in cui è nata, e qui ogni render ha un ambiente diverso.

I rimedi sono tre, e rispondono a domande diverse.

1. Il nuovo valore dipende solo dal precedente: si usa un aggiornatore.
2. Il lavoro va rifatto quando il valore cambia: si aggiunge il valore alle dipendenze. Per `bpm` è giusto, l'intervallo va ricreato.
3. Il lavoro deve continuare, ma leggere il valore più recente: si usa un ref aggiornato dopo ogni render.

La tappa sceglie il terzo per `steps`, `muted` e `soundTypes`:

```js title="step5_react_csr/step5_react_csr/src/hooks/useSequencer.js"
  const stateRef = useRef({ steps, muted, soundTypes, activeIndex });
  useEffect(() => {
    stateRef.current = { steps, muted, soundTypes, activeIndex };
  });
```

Un ref è un oggetto `{ current }` che resta lo stesso per tutta la vita dell'istanza. Modificarlo non provoca render, e per questo non va usato per ciò che si mostra. La scrittura sta in un effetto senza elenco di dipendenze, quindi avviene dopo ogni render confermato: scriverlo durante il render lo legherebbe a un render che React potrebbe scartare. Da React 19.2 c'è un hook dedicato, `useEffectEvent`, che estrae da un effetto la parte che deve leggere i valori più recenti senza riavviarlo.

## Effetti: sincronizzare e pulire

Un effetto è una coppia: una preparazione che collega il componente a un sistema esterno e una pulizia che lo scollega. L'elenco delle dipendenze dice quando la coppia va ripetuta. Dopo il commit React confronta ogni dipendenza con quella precedente tramite `Object.is`; se una differisce esegue la pulizia vecchia, con i valori vecchi, e poi la preparazione nuova.

```js title="step5_react_csr/step5_react_csr/src/hooks/useSequencer.js"
    timerRef.current = setInterval(tick, beatMs());
    // ...
    return () => clearInterval(timerRef.current);
  }, [playing, beatMs]);
```

Seguiamo il cambio da 120 a 90 BPM mentre suona.

1. `setBpm(90)` innesca un render. `beatMs`, conservata da `useCallback` con dipendenza `[bpm]`, è una funzione nuova.
2. React conferma il render e confronta `[true, beatMs]` con il precedente: la seconda voce è cambiata.
3. Esegue la pulizia: il vecchio intervallo di 500 ms è cancellato.
4. Esegue la preparazione: nasce un intervallo di 667 ms, che comincia a contare da adesso.

Il punto 4 spiega un comportamento udibile. Trascinando il cursore dei BPM il timer riparte a ogni variazione, e finché i cambi arrivano più fitti di un battito nessun tick scatta. Il pattern si ferma mentre si trascina. La pulizia è corretta; è il progetto a legare la durata del battito alla vita del timer. Il modulo 4 ha mostrato la strada alternativa, un pianificatore che legge il tempo a ogni giro, e il modulo 15 la realizza.

Le dipendenze non si scelgono: si ricavano dal codice dell'effetto. Ogni valore reattivo letto dentro va elencato. Se l'elenco completo riavvia l'effetto troppo spesso, si cambia il codice perché legga meno valori, non si accorcia l'elenco. La regola `exhaustive-deps` del plugin ESLint per React lo controlla.

L'oscilloscopio mostra una pulizia ben fatta. `requestAnimationFrame` si riprogramma da solo, quindi non c'è un unico identificatore da cancellare; il flag `alive`, catturato da quella specifica preparazione, spegne il ciclo giusto anche se nel frattempo ne è partito un altro.

## StrictMode come strumento di misura

`main.jsx` avvolge `App` in `<StrictMode>`. In sviluppo React fa allora più lavoro del necessario, di proposito:

- esegue due volte il corpo dei componenti e le funzioni che devono essere pure: inizializzatori, aggiornatori, funzioni di `useMemo` e riduttori;
- al montaggio esegue ogni effetto, poi la sua pulizia, poi di nuovo l'effetto.

In produzione nulla di questo accade. Se due esecuzioni danno un risultato diverso da una, la funzione non era pura, e il difetto esisteva già: StrictMode lo rende visibile.

### Il suono nell'aggiornatore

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

La funzione passata a `setActiveIndex` deve soltanto calcolare il nuovo indice. Qui fa anche partire un suono. Ho contato le chiamate a `Audio.trigger` con react-dom 18.3.1 in jsdom, facendo scattare i tick a mano:

| Tick | Passo | Produzione | Sviluppo con StrictMode |
|---|---|---|---|
| primo | 0, acceso | 1 | 1 |
| secondo | 1, spento | 0 | 0 |
| terzo | 2, acceso | 1 | 2 |

In sviluppo dal terzo tick in poi ogni colpo parte due volte. I due suoni nascono quasi nello stesso istante dell'orologio audio, quindi non si sente un'eco ma un colpo più forte, con il rischio di distorsione. È un sintomo facile da attribuire alla sintesi.

Il primo tick fa eccezione perché React, quando la coda è vuota, può calcolare il nuovo stato subito, fuori dal render, e riusare quel risultato. È un dettaglio interno, e indica un secondo problema: non sappiamo quando l'aggiornatore viene eseguito. Può accadere al momento della chiamata o al render successivo. Per un suono, che ha bisogno di un istante preciso, è una base sbagliata anche in produzione.

### Il pattern che sparisce

```js title="step5_react_csr/step5_react_csr/src/hooks/useSequencer.js"
    setMuted(prev => {
      if (!prev) {
        stepsBackup.current = [...steps];
        setSteps(Array(STEP_COUNT).fill(false));
      } else {
        setSteps([...stepsBackup.current]);
        stepsBackup.current = initSteps();
      }
      return !prev;
    });
```

Questo aggiornatore modifica un ref e chiama un'altra funzione di stato. Eseguiamolo due volte al momento di togliere il muto, con `prev` uguale a `true` in entrambe.

1. Prima esecuzione: `setSteps` riceve una copia del backup, con i passi accesi. Poi il backup viene azzerato.
2. Seconda esecuzione: `setSteps` riceve una copia del backup, che ora è vuoto.
3. React applica i due aggiornamenti in ordine. Vince l'ultimo.

La misura, fatta dopo aver spento uno degli otto passi iniziali, conferma: 7 passi accesi prima del muto, 0 durante, 0 dopo. In produzione tornano 7. C'è un'eccezione che confonde: a pagina appena caricata il primo ciclo restituisce il pattern, 8, 0, 8, e il difetto compare dal secondo. Come al primo tick, l'aggiornatore è stato eseguito una volta sola.

C'è poi un difetto che si manifesta ovunque: un passo acceso mentre il muto è attivo viene cancellato dal ripristino. L'origine comune è che `muted` viene rappresentato due volte, come flag e come array svuotato. Il tick controlla già `!m`, quindi basta il flag.

## Quando un effetto non serve

La documentazione di React propone una domanda utile: questo codice deve girare perché il componente è visibile, o perché l'utente ha fatto qualcosa? Nel primo caso è un effetto, nel secondo appartiene al gestore dell'evento.

- Un valore calcolabile dallo stato si calcola nel render. `step 05` non è stato e non richiede effetti.
- Una reazione a un click sta nel gestore. L'anteprima del suono in `toggleStep` è al posto giusto.
- Azzerare tutto lo stato quando cambia un'identità si ottiene cambiando la `key` del componente.
- Una sorgente esterna che notifica i cambiamenti si legge con `useSyncExternalStore`, che vedremo nel modulo 15.

La tappa contiene un caso dubbio: `setActiveIndex(-1)` dentro l'effetto, quando `playing` diventa falso. Premendo stop React esegue `App` con `playing` falso e l'indice ancora vecchio, conferma, lancia l'effetto, e questo innesca un secondo giro. Misurato: due esecuzioni di `App` e 32 di `StepButton`. Si evita trattando l'indice come irrilevante quando non si suona, oppure azzerandolo nello stesso gestore che ferma la riproduzione.

## Che cosa correggere nella tappa originale

- `useSequencer.js`, righe 86-93: suono dentro l'aggiornatore. L'indice corrente va in un ref, che il tick legge e scrive; lo stato serve solo a disegnare.
- `useSequencer.js`, righe 119-128: `setSteps` e scritture su ref dentro l'aggiornatore di `setMuted`. Il commento della riga 61 ne spiega l'intenzione, non il rischio.
- `useSequencer.js`, riga 12: un hook con stato e timer non è "una funzione pura di React". È provabile, ma chiamandolo dentro un componente.
- `audio.js`, righe 9-11: il commento cita `src/hooks/useAudio.js`, che non esiste.
- `main.jsx`, righe 16-17: StrictMode non si limita a rieseguire i componenti; ripete anche aggiornatori ed effetti.

La versione corretta del tick e del muto:

```js title="esempio"
const passoRef = useRef(-1);

// dentro l'effetto, al posto del vecchio tick
const tick = () => {
  const next = (passoRef.current + 1) % STEP_COUNT;
  passoRef.current = next;
  const { steps: s, muted: m, soundTypes: st } = stateRef.current;
  if (!m && s[next]) Audio.trigger(st[next]);
  setActiveIndex(next);
};

// nel ramo !playing, accanto a setActiveIndex(-1)
passoRef.current = -1;

const toggleMute = useCallback(() => setMuted(prev => !prev), []);
```

Ripetendo le misure con StrictMode si ottiene un suono per passo, e 7 passi accesi prima, durante e dopo il muto. Cambia una cosa sola per chi guarda: con il muto attivo il pattern resta visibile.

## Esperimento guidato

Lavora su una copia della tappa 5 in sviluppo.

1. In `audio.js` aggiungi `console.log('trigger', type, this._ctx?.currentTime)` all'inizio di `trigger`. Premi play. Conta le righe per ogni passo acceso e confronta i tempi delle coppie: coincidono o quasi.
2. Togli `<StrictMode>` da `main.jsx` e ripeti. Una riga per passo. Il difetto non è scomparso, è scomparso lo strumento che lo mostra. Rimetti StrictMode.
3. Accendi e spegni il muto due volte. Al secondo ciclo, se non già al primo, il pattern non torna. Scrivi su carta le due esecuzioni dell'aggiornatore prima di correggere.
4. Applica le due correzioni e ripeti i passi 1 e 3.
5. Con il sequencer in funzione trascina lentamente il cursore dei BPM per due secondi. Ascolta il vuoto e ritrovalo nella sequenza pulizia, preparazione.
6. Commenta `return () => clearInterval(timerRef.current);` e cambia i BPM tre volte. Gli intervalli si sommano: il passo attivo accelera e salta.
7. Nell'effetto del clock sostituisci `stateRef.current` con `{ steps, muted, soundTypes }` senza toccare le dipendenze. Avvia, poi modifica il pattern: senti quello vecchio. È una chiusura stantia. Ripristina.

## Errori frequenti

- Silenziare l'avviso sulle dipendenze. L'effetto continua a leggere valori vecchi, e l'errore si sposta lontano.
- Mettere nelle dipendenze un oggetto creato nel render: è diverso ogni volta, l'effetto riparte sempre.
- Usare un flag "già eseguito" in un ref per evitare la doppia esecuzione degli effetti. Nasconde una pulizia mancante.
- Leggere lo stato subito dopo averlo impostato, nella stessa funzione. La costante è quella del render corrente.
- Dichiarare `async` la funzione dell'effetto. Restituirebbe una promessa al posto della pulizia. La funzione asincrona va definita dentro, con un flag per ignorare le risposte arrivate tardi.
- Mostrare a schermo il valore di un ref. Cambia senza che nessuno ridisegni.

- Leggere `useEffect` come la traduzione di montaggio, aggiornamento e smontaggio delle classi. Un effetto conosce due soli momenti, iniziare e smettere di sincronizzare, e può ripeterli molte volte mentre il componente resta montato: ogni cambio di `bpm` ferma e riavvia il timer. La domanda utile non è "quando gira", ma "che cosa va scollegato perché possa ricominciare".

## Laboratorio

In `laboratori/10-mini-hook/` costruisci il meccanismo. Nell'esercizio A completi `useState`, `useRef`, `useEffect`, il confronto delle dipendenze e l'ordine delle pulizie. Fra le prove trovi la chiusura stantia e l'aggiornatore impuro eseguito due volte. Nell'esercizio B aggiungi `useMemo`, da cui `useCallback` si ottiene in una riga.

Comincia da `dipendenzeCambiate`, poi `useRef`, che è la cella più semplice. In `useState` ricorda che la coda si smaltisce al render, non nella funzione che imposta.

Il modello ha due semplificazioni: React può calcolare in anticipo il primo aggiornamento della coda, come abbiamo visto, e pianifica da solo il nuovo render, mentre qui lo chiedi con `flush()`.

```powershell
node --test laboratori/10-mini-hook/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/10-mini-hook/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

## Domande di verifica

1. Perché un hook non può stare dentro un `if`?

<details><summary>Risposta</summary>

React associa ogni chiamata a una cella per ordine. Se una chiamata manca, le successive leggono la cella sbagliata. La condizione va messa dentro l'hook, per esempio nel corpo dell'effetto.

</details>

2. `stateRef` viene aggiornato in un effetto senza dipendenze. Che cosa cambierebbe con `[]`?

<details><summary>Risposta</summary>

La scrittura avverrebbe solo al montaggio. Il tick leggerebbe per sempre pattern, muto e suoni iniziali: il ref ci sarebbe ancora, ma conterrebbe una fotografia vecchia.

</details>

3. In produzione il doppio suono non si verifica. Perché va corretto comunque?

<details><summary>Risposta</summary>

L'aggiornatore viene eseguito quando React decide, subito o durante un render, e un render può essere ripetuto o scartato. Il suono dipende così da una scelta interna della libreria. In più lo sviluppo si comporta in modo diverso dalla produzione, e questo rende inaffidabile ogni prova a orecchio.

</details>

4. Cambiando `bpm`, quale valore vede la pulizia dell'effetto?

<details><summary>Risposta</summary>

Le variabili del render che ha creato quell'effetto, quindi quelle vecchie. Nella tappa la pulizia legge `timerRef.current`, che in quel momento contiene ancora il vecchio identificatore, perché la nuova preparazione parte dopo.

</details>

5. Togliere il muto con StrictMode azzera il pattern, metterlo no. Perché?

<details><summary>Risposta</summary>

Il ramo che attiva il muto è ripetibile: copia `steps`, che nelle due esecuzioni è la stessa costante del render. Il ramo che lo toglie legge il backup e poi lo distrugge, quindi la seconda esecuzione trova un dato diverso dalla prima.

</details>

## Limite e passo successivo

Gli hook risolvono la vita del componente nel browser, ma tutto comincia quando il JavaScript è arrivato. Fino ad allora la pagina è un `div` vuoto. Il [modulo 11](11-ssr-hydration.md) esegue gli stessi componenti sul server, e scopre che la purezza del render serve anche lì: le due esecuzioni, in due ambienti diversi, devono coincidere.

## Fonti

- [React: State as a Snapshot](https://react.dev/learn/state-as-a-snapshot)
- [React: Queueing a Series of State Updates](https://react.dev/learn/queueing-a-series-of-state-updates)
- [React: Synchronizing with Effects](https://react.dev/learn/synchronizing-with-effects)
- [React: Lifecycle of Reactive Effects](https://react.dev/learn/lifecycle-of-reactive-effects)
- [React: You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)
- [React: StrictMode](https://react.dev/reference/react/StrictMode)
- [React: useEffectEvent](https://react.dev/reference/react/useEffectEvent)
- [React: Rules of Hooks](https://react.dev/reference/rules/rules-of-hooks)
