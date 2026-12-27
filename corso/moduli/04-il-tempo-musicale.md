---
titolo: Il tempo musicale
parte: I Fondamenta
tappa: 0 e 9
durata: 120
prerequisiti: [2, 3]
covers-paths:
  - step0_vanilla/step0_vanilla/script.js
  - step9_react_vite_ts/src/audio/pianificatore.ts
  - step9_react_vite_ts/src/audio/motore.ts
---

# 4. Il tempo musicale

Un colpo in ritardo di 20 millisecondi si sente, e un thread di pagina può essere occupato dieci volte tanto. Come si suona a tempo da un ambiente che non garantisce quando il codice verrà eseguito?

## Che cosa saprai fare

- Convertire BPM[^bpm] e suddivisioni in durate, e accorgerti quando un sequencer avanza alla velocità sbagliata.
- Distinguere deriva e tremolio di un timer, e misurarli.
- Ricavare l'ampiezza di una finestra di pianificazione anticipata dal ritardo che deve assorbire.
- Scrivere un pianificatore come funzione pura del tempo, con swing e cambi di velocità, e provarlo senza audio né browser.

## Il problema

La tappa 0 fa avanzare la sequenza così:

```js title="step0_vanilla/step0_vanilla/script.js"
function clock() {
  activeStepIndex = (activeStepIndex + 1) % 16;

  // Trigger sound for all active steps at this position
  // (In this single-row version, only the step at activeStepIndex triggers)
  if (!mute && selectedSteps[activeStepIndex]) {
    triggerSound(activeStepIndex);
  }

  render();
}
```

`setInterval` la chiama a intervalli regolari, e `triggerSound` legge `currentTime` e suona subito. L'istante del colpo è quindi quello in cui il thread della pagina riesce a eseguire la callback. Nel [modulo 02](02-eventi-event-loop-mvc.md) abbiamo visto che un timer accoda un task, e che un task aspetta il suo turno. Il ritmo della musica dipende perciò da tutto ciò che il thread sta facendo: calcolo degli stili, raccolta della memoria, un'estensione del browser.

Prima di occuparci della precisione, però, c'è da controllare che la velocità sia quella giusta.

## L'aritmetica di battiti e suddivisioni

BPM conta le *semiminime* al minuto, nel tempo di 4/4 un movimento della battuta. Una semiminima dura 60 / bpm secondi. Una griglia di sedici passi rappresenta di norma una battuta divisa in *sedicesimi*, quattro per movimento, quindi un passo dura 60 / bpm / 4 secondi.

| Durata | Formula in ms | A 120 BPM | A 90 BPM |
|---|---|---|---|
| Battuta di 4/4 | 4 · 60000 / bpm | 2000 | 2666,7 |
| Semiminima | 60000 / bpm | 500 | 666,7 |
| Croma | 60000 / bpm / 2 | 250 | 333,3 |
| Sedicesimo | 60000 / bpm / 4 | 125 | 166,7 |
| Terzina di crome | 60000 / bpm / 3 | 166,7 | 222,2 |

La tappa 0 calcola invece questo:

```js title="step0_vanilla/step0_vanilla/script.js"
function getBeatInterval() {
  return Math.round(60000 / bpm);  // ms per beat at given BPM
}
```

e lo usa come intervallo fra uno step e il successivo. A 120 BPM ogni step dura 500 ms, cioè una semiminima. Il giro di sedici passi richiede 8 secondi: quattro battute al posto di una. Letta come griglia di sedicesimi, la macchina suona quattro volte più lenta di quanto dichiara, e il cursore da 60 a 200 copre velocità effettive fra 15 e 50. Il ritmo dimostrativo, che accende un passo sì e uno no, diventa una successione di colpi a un secondo l'uno dall'altro.

Il nome della funzione è onesto, restituisce la durata di un battito. A essere sbagliato è l'uso, che tratta un passo come un battito. Per correggere basta dividere per quattro nei due punti in cui si avvia il timer.

### Lo swing

Con lo *swing* i sedicesimi dispari arrivano in ritardo. Si ragiona a coppie: due sedicesimi occupano sempre la stessa durata, e cambia il punto in cui cade il secondo. Lo si esprime con la quota della coppia presa dal primo.

| Quota | Il secondo cade dopo, a 120 BPM | Carattere |
|---|---|---|
| 50% | 125 ms | dritto |
| 58% | 145 ms | appena sbilanciato |
| 66,7% | 166,7 ms | terzinato |
| 75% | 187,5 ms | puntato |

Se `d` è la durata del sedicesimo e `s` la quota, il ritardo rispetto alla griglia è (2s - 1) · d. Con s = 2/3 e d = 125 si ottengono 41,7 ms. I passi pari restano sulla griglia, quindi la durata della battuta non cambia.

Un `setInterval` con periodo fisso non può suonarlo. Occorre una funzione che, dato il numero del passo, dica quando cade.

## Due orologi

Nella pagina convivono due modi di misurare il tempo. Quello del thread principale governa `setInterval`: una promessa del tipo "non prima di". Quello del contesto audio, `currentTime`, conta i campioni prodotti dal motore, ed è lo stesso orologio che decide quando un suono programmato con `start(t)` comincia davvero.

I difetti del primo sono due e vanno tenuti separati. Il *tremolio* (jitter) è la variazione di ogni scatto attorno al momento ideale. La *deriva* è l'accumulo: dopo molti scatti, quanto si è lontani da dove si dovrebbe essere. Un timer può tremare senza derivare, se i ritardi si compensano.

La specifica HTML descrive la ripetizione così: eseguita la callback, si riparte da capo con lo stesso ritardo. Preso alla lettera, ogni ritardo si somma ai successivi. I browser possono fare meglio, ma nessuno è tenuto a farlo. Ecco 80 scatti di `setInterval(f, 125)`, dieci secondi nominali, misurati con `performance.now()` su una macchina Windows 11. "Sotto carico" vuol dire che ogni otto scatti, 60 ms dopo lo scatto, un ciclo vuoto occupa il thread per 180 ms.

| Ambiente | Intervallo minimo e massimo | Ritardo dopo 80 scatti |
|---|---|---|
| Chrome 156, pagina a riposo | da 109,8 a 140,0 ms | 15 ms |
| Chrome 156, sotto carico | da 110,7 a 244,2 ms | 1252 ms |
| Node 26, a riposo | da 124,2 a 140,8 ms | 419 ms |
| Node 26, sotto carico | da 125,1 a 244,1 ms | 1800 ms |

È una sola esecuzione per riga, su una macchina: i valori cambiano altrove, il comportamento è quello da osservare. A riposo Chrome recupera e quasi non deriva, però trema di 15 ms in entrambi i sensi. Node somma i ritardi. Sotto carico derivano entrambi, e il ritardo di Chrome, 1252 ms, vale dieci sedicesimi: gli scatti che cadono mentre il thread è occupato non vengono recuperati uno per uno.

Una pagina in secondo piano sta ancora peggio, perché i browser possono portare il ritardo minimo dei timer a un secondo o più. Alcuni lo evitano quando la pagina produce audio, ma le regole dipendono dal browser.

## La pianificazione anticipata, passo per passo

L'idea è separare la domanda "che cosa va suonato" dalla domanda "quando". Un timer impreciso si sveglia spesso e programma sull'orologio audio, con `start(t)`, tutti i suoni che cadono in un breve futuro. Il timer decide in anticipo, l'orologio audio esegue con la precisione del campione. Se il timer arriva tardi ma il suono è già in calendario, non succede niente.

Chiamiamo T il periodo del timer e W l'ampiezza della finestra. A ogni risveglio, all'istante p, si programmano gli eventi fino a p + W che non erano già stati programmati. La fine dell'ultima finestra si chiama *orizzonte*, e la finestra nuova comincia esattamente lì.

Con T = 25 ms, W = 100 ms, 120 BPM a sedicesimi e il primo passo a 100 ms:

| Risveglio | Finestra | Eventi | Anticipo |
|---|---|---|---|
| 0 | [0, 100) | nessuno | |
| 25 | [100, 125) | passo 0 a 100 | 75 |
| 50 | [125, 150) | nessuno | |
| 75, 100, 125 | fino a 225 escluso | nessuno | |
| 150 | [225, 250) | passo 1 a 225 | 75 |

Il passo 0 cade sul confine fra le prime due finestre. Appartiene alla seconda, perché gli intervalli includono l'estremo sinistro ed escludono il destro. Se li includessero entrambi verrebbe suonato due volte, se li escludessero entrambi mai.

### Quanto dev'essere larga la finestra

Prendiamo un evento all'istante e. Al risveglio precedente a quello che lo programma, l'evento era ancora oltre l'orizzonte, quindi quel risveglio è avvenuto al più tardi in e - W. Il successivo arriva dopo T, più un ritardo D dovuto al thread occupato. L'evento viene dunque programmato non oltre e - W + T + D, e l'anticipo è almeno

```text title="esempio"
anticipo >= W - T - D
```

Perché nessun suono arrivi tardi serve D <= W - T. Con W = 100 e T = 25 si assorbono blocchi fino a 75 ms. In pratica un po' meno, perché `currentTime` avanza a scatti: sulla macchina di prova di 8 o 10,7 ms alla volta.

Riprendiamo l'esempio con un blocco di 60 ms che comincia subito dopo il risveglio a 225, che ha portato l'orizzonte a 325. Il timer dovuto a 250 parte a 286 e programma [325, 386): il passo 2, a 350, ha ancora 64 ms di anticipo. Se il blocco dura 180 ms, il risveglio slitta a 406 e il passo 2 è già in ritardo di 56 ms, mentre il passo 3, a 475, è salvo.

La misura concorda. Con 80 eventi programmati in Chrome 156, T = 25, W = 100 e un blocco del thread ogni 500 ms:

| Durata del blocco | Anticipo minimo | Eventi in ritardo |
|---|---|---|
| nessun blocco | 68 ms | 0 su 80 |
| 60 ms | 39 ms | 0 su 80 |
| 180 ms | -80 ms | 19 su 80 |

Allora perché non una finestra di due secondi? Perché ciò che è programmato è deciso. Se l'utente spegne un passo o cambia velocità, i suoni già consegnati partono lo stesso, a meno di tenerne traccia e annullarli. W è il ritardo massimo con cui la macchina reagisce. Cento millisecondi sono un compromesso ragionevole per una pagina visibile; T può restare piccolo, perché un risveglio a vuoto costa quasi nulla.

<div data-demo="jitter"></div>

## Un pianificatore che non conosce l'orologio

La parte difficile da provare di un sequencer è quella che dipende dal tempo che passa. Si può togliere: chi pianifica riceve l'intervallo come argomento e restituisce gli eventi. Nessun timer, nessun contesto audio, nessuna variabile esterna.

```js title="esempio"
// Eventi con istante in [da, a), griglia dritta.
function pianifica({ origine, durata, passi }, da, a) {
  const eventi = [];
  let k = Math.max(0, Math.floor((da - origine) / durata) - 1);
  for (let tempo = origine + k * durata; tempo < a; tempo = origine + ++k * durata) {
    const casella = k % passi.length;
    if (tempo >= da && passi[casella]) eventi.push({ step: k, casella, tempo });
  }
  return eventi;
}
```

Lo stato contiene l'istante di partenza, la durata del passo e il pattern. Il passo k è assoluto e cresce sempre; la casella è il suo resto. Il tempo si calcola ogni volta dall'origine, con una moltiplicazione, così due finestre diverse che valutano lo stesso k ottengono lo stesso numero, bit per bit. È questo a garantire che un evento sul confine stia in una sola delle due: `tempo < a` nella prima e `tempo >= da` nella seconda sono l'una la negazione dell'altra, quando a e da sono lo stesso valore. La divisione serve soltanto a trovare da dove cominciare. Partire da un passo prima è una precauzione che costa un confronto: così la correttezza non dipende da come la divisione arrotonda.

Attorno a questa funzione resta un guscio sottile, il solo a toccare orologi e suoni:

```js title="esempio"
let orizzonte = contesto.currentTime;
const timer = setInterval(() => {
  const nuovo = contesto.currentTime + 0.1;
  if (nuovo <= orizzonte) return;
  for (const e of pianifica(stato, orizzonte, nuovo)) suona(e.casella, e.tempo);
  orizzonte = nuovo;
}, 25);
```

Per collegarlo alla tappa 0, `triggerSound` dovrebbe accettare l'istante come secondo parametro invece di leggere `currentTime`. Tutto il resto della funzione usa già `now` come base, quindi cambiano soltanto la firma e quella riga. Il vantaggio è concreto: mezz'ora di musica, 14.400 passi, si verifica in una ventina di millisecondi (una esecuzione con Node 26) chiamando la funzione con finestre di ampiezza irregolare.

Il progetto della tappa 9 adotta la stessa divisione con uno stato diverso. La sua `pianifica` riceve un cursore, cioè il prossimo passo e il suo istante sulla griglia, e restituisce quello da cui ripartire; un passo già trascorso lo salta da sé. Anche lo swing ha un'altra unità: è il ritardo come frazione del passo, cioè 2s - 1, quindi 0,33 corrisponde a una quota del 66,5%.

### Cambiare velocità senza saltare

Se durante la riproduzione si cambia `durata` lasciando ferma l'origine, tutti i passi si spostano, anche quelli passati. Dopo 1 secondo a 120 BPM sono trascorsi 8 sedicesimi. A 60 BPM, con la stessa origine, lo stesso istante corrisponde al passo 4: la sequenza torna indietro.

La posizione musicale deve restare continua, quindi si sposta l'origine. Va scelto anche il punto in cui agganciare il cambio, e quel punto è l'orizzonte e non l'istante attuale: ciò che precede l'orizzonte è già stato consegnato alla vecchia velocità. Scalando la distanza fra origine e orizzonte del rapporto fra le velocità si ottiene

```text title="esempio"
nuovaOrigine = orizzonte - (orizzonte - origine) * (bpmVecchio / bpmNuovo)
```

Nell'esempio, con l'orizzonte a 1 s e l'origine a 0, la nuova origine è 1 - 1 · 2 = -1. Il passo 8 cade a -1 + 8 · 0,25 = 1, dove era prima, e il passo 9 a 1,25. Tutte le distanze dall'orizzonte vengono moltiplicate per lo stesso fattore positivo, perciò chi stava dopo resta dopo e nessun passo si perde o si ripete.

### Mostrare ciò che si sente

Se la griglia si illumina quando il suono viene programmato, la luce anticipa l'orecchio fino a 100 ms. La vista deve seguire l'orologio audio: gli eventi programmati si mettono in una coda, e a ogni `requestAnimationFrame` si mostra l'ultimo il cui istante è già passato secondo `currentTime`. Con uscite lente, come le cuffie senza filo, si sottrae anche `outputLatency` dove disponibile.

## Che cosa correggere nella tappa originale

La velocità è quattro volte inferiore a quella dichiarata, per la confusione fra battito e passo descritta sopra (`script.js:356`, usata a `script.js:376` e `script.js:396`). Anche il documento, al paragrafo 5.3, chiama `clock` ogni 500 ms commentando "120 BPM = 500 ms per beat".

Trascinare il cursore dei BPM ferma la musica. Il gestore di `oninput` azzera il timer e lo riavvia a ogni evento:

```js title="step0_vanilla/step0_vanilla/script.js"
    clearInterval(clockTimer);
    clockTimer = setInterval(clock, getBeatInterval());
```

Durante il trascinamento gli eventi arrivano a distanza di pochi millisecondi, e ogni riavvio fa ripartire il conteggio da zero. Simulando nel browser tre secondi di trascinamento, con un evento ogni 50 ms attorno a 120 BPM, gli scatti sono stati zero; nei tre secondi successivi, a cursore fermo, sei (`script.js:395`). Anche una singola modifica allunga il passo in corso, perché il tempo già trascorso viene dimenticato.

Il primo colpo arriva in ritardo. `setInterval` attende un intervallo completo prima della prima chiamata (`script.js:376`), quindi dopo `PLAY` c'è mezzo secondo di silenzio a 120 BPM e un secondo intero a 60.

L'arrotondamento sposta leggermente la velocità. A 127 BPM una semiminima dura 472,44 ms, che `Math.round` porta a 472: la macchina suona a 127,12 BPM e guadagna 56 ms ogni minuto. Da sola nessuno lo noterebbe; accanto a un'altra macchina a 127 lo scarto diventa udibile in poco tempo. L'arrotondamento non è evitabile con `setInterval`, che accetta solo millisecondi interi, e scompare lavorando in secondi sull'orologio audio.

## Esperimento guidato

Serve la tappa 0 aperta, con la console a portata di mano.

1. Misura la velocità. Lascia acceso solo il primo passo, spegnendo gli altri del ritmo dimostrativo, metti 120 BPM, premi `PLAY` e cronometra dieci giri: 80 secondi invece di 20. Poi scrivi `getBeatInterval = () => 60000 / bpm / 4`, ferma e riavvia. La sostituzione funziona perché le funzioni dichiarate al livello più alto sono globali, ed è un limite che ritroveremo nel [modulo 05](05-closure-module-pattern.md).
2. Alla velocità corretta, trascina il cursore avanti e indietro per qualche secondo. La sequenza si blocca e riparte quando ti fermi.
3. Misura il tremolio di `setInterval`. Il frammento stampa gli scostamenti dal momento ideale di 40 scatti; ripetilo mentre ridimensioni la finestra.

```js title="esempio"
const inizio = performance.now(), scarti = [];
const id = setInterval(() => {
  scarti.push(Math.round(performance.now() - inizio - (scarti.length + 1) * 125));
  if (scarti.length === 40) { clearInterval(id); console.log(scarti.join(' ')); }
}, 125);
```

4. Ascolta la differenza. Premi `PLAY` e poi `STOP`, così il contesto audio esiste, quindi incolla il blocco seguente. `metronomo(false)` suona dal timer, `metronomo(true)` programma in anticipo; entrambi subiscono un blocco di 60 ms ogni mezzo secondo e durano cinque secondi.

```js title="esempio"
function tic(t) {
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.frequency.value = 1000;
  g.gain.setValueAtTime(0.4, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
  o.connect(g).connect(audioCtx.destination);
  o.start(t); o.stop(t + 0.05);
}
function metronomo(anticipa) {
  const origine = audioCtx.currentTime + 0.1;
  let k = 0;
  const battito = anticipa
    ? setInterval(() => { while (origine + k * 0.125 < audioCtx.currentTime + 0.1) tic(origine + k++ * 0.125); }, 25)
    : setInterval(() => tic(audioCtx.currentTime), 125);
  const blocco = setInterval(() => { const f = performance.now() + 60; while (performance.now() < f); }, 490);
  setTimeout(() => { clearInterval(battito); clearInterval(blocco); }, 5000);
}
```

5. Porta il blocco da 60 a 180 e ripeti `metronomo(true)`. Ora anche la versione anticipata zoppica, come prevede la disuguaglianza: 180 supera 75. Allarga la finestra da 0,1 a 0,3 e il ritmo torna regolare.

## Errori frequenti

Aumentare la precisione chiedendo un timer più rapido. Un `setInterval` da 5 ms trema quanto uno da 125 e aspetta gli stessi blocchi. A rendere preciso il suono è l'istante passato a `start`.

Confrontare o sommare tempi di orologi diversi. `performance.now()` e `currentTime` hanno origini, unità e velocità leggermente diverse. Si sceglie l'orologio audio e si resta lì.

Tenere un contatore "prossimo passo" nel guscio e uno nella vista. Prima o poi divergono. Il numero del passo si ricava dal tempo.

Ignorare gli eventi scaduti. Se la pagina resta sospesa dieci secondi, al risveglio la finestra contiene ottanta passi arretrati e `start` con un istante passato suona subito: partono tutti insieme. Il guscio deve scartare ciò che è troppo in ritardo.

Accumulare `prossimo += durata` con una durata arrotondata al millisecondo. L'errore si ripete a ogni passo. La somma in virgola mobile, senza arrotondamento, sbaglia di quantità trascurabili, ma rende più difficile saltare a una posizione. In cambio semplifica il cambio di velocità, che vale dal passo successivo senza spostare alcuna origine: è la scelta della tappa 9.

## Laboratorio

`laboratori/04-pianificatore-lookahead/` chiede il pianificatore completo: durata del sedicesimo, istante di un passo con lo swing, eventi in una finestra, cambio di velocità agganciato all'orizzonte. Le prove simulano un minuto di timer irregolare con venti combinazioni di swing e velocità, e controllano che i passi arrivino tutti, una volta e in ordine; un'altra mette i confini esattamente sugli eventi. Dalla cartella `corso/`, in PowerShell:

```powershell
node --test laboratori/04-pianificatore-lookahead/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/04-pianificatore-lookahead/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

La versione dritta è quasi tutta in questo modulo. Con lo swing un passo dispari cade più tardi di quanto la divisione faccia credere, al massimo di mezzo passo: prima di toccare il punto di partenza della ricerca, verifica se basta quello della versione dritta.

## Domande di verifica

1. A 100 BPM, quanto dura un sedicesimo e quanto un giro di sedici passi? Quanto durerebbe il giro nella tappa 0?

<details><summary>Risposta</summary>

60 / 100 / 4 = 0,15 secondi, quindi 2,4 secondi a giro. La tappa 0 usa 600 ms a passo e impiega 9,6 secondi.

</details>

2. Vuoi tollerare blocchi del thread di 150 ms con un timer da 50 ms. Quanto deve essere larga almeno la finestra, e che cosa peggiora?

<details><summary>Risposta</summary>

Almeno 200 ms, più un margine per gli scatti di `currentTime`. Peggiora la prontezza: spegnere un passo può richiedere fino a 200 ms per avere effetto, se non si annullano i suoni già programmati.

</details>

3. Perché le finestre sono chiuse a sinistra e aperte a destra?

<details><summary>Risposta</summary>

Perché finestre consecutive condividono un estremo. Con questa convenzione ogni istante appartiene a una sola finestra, quindi un evento sul confine viene restituito una volta. Funzionerebbe anche la convenzione opposta, purché sempre la stessa.

</details>

4. A 120 BPM con swing al 66,7%, in che istanti cadono i passi da 0 a 3, contando dall'origine?

<details><summary>Risposta</summary>

0, 166,7, 250 e 416,7 ms. I pari restano ogni 250 ms, i dispari arrivano 41,7 ms dopo la griglia.

</details>

5. Un timer trema di 15 ms attorno all'istante ideale ma dopo un'ora è ancora allineato. È adatto a suonare direttamente? E a svegliare un pianificatore con W = 100 e T = 25?

<details><summary>Risposta</summary>

A suonare no: lo scarto riguarda ogni singolo colpo, e l'assenza di deriva non lo corregge. A svegliare il pianificatore sì, perché 15 ms sono molto meno dei 75 che la finestra assorbe, e l'istante dei suoni non dipende dal timer.

</details>

## Limite e passo successivo

Con questo modulo la parte sulle fondamenta è completa: sappiamo come nasce la pagina, come reagisce, come suona e come tiene il tempo. Tutto il codice visto finora, però, vive in un unico spazio di nomi. L'esperimento ha sostituito `getBeatInterval` dalla console con una riga, e uno script qualsiasi nella pagina potrebbe fare lo stesso senza volerlo. Il [modulo 05](05-closure-module-pattern.md) riparte da quella riga e costruisce il primo confine, usando soltanto le funzioni.

Fra questa tappa e la prossima passano gli anni di jQuery, che le undici tappe saltano: chi vuole seguire l'ordine storico può leggere ora il [modulo 23](23-jquery-e-i-plugin.md), dopo il 05 per la forma dei plugin.

## Fonti

- [W3C, Web Audio API, currentTime e start](https://www.w3.org/TR/webaudio-1.0/)
- [HTML Standard, timer](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html)
- [MDN, setInterval](https://developer.mozilla.org/en-US/docs/Web/API/Window/setInterval)
- [MDN, setTimeout, ritardi nelle schede inattive](https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout)
- [MDN, tecniche avanzate: riproduzione a tempo](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Advanced_techniques)

[^bpm]: Beats per minute, battiti al minuto.
