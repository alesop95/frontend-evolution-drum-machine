---
titolo: Web Audio e la sintesi dei suoni
parte: I Fondamenta
tappa: 0
durata: 120
prerequisiti: [1, 2]
covers-paths:
  - step0_vanilla/step0_vanilla/script.js
---

# 3. Web Audio e la sintesi dei suoni

Nella cartella della tappa 0 non c'è nessun file audio. La cassa, il rullante e il piatto nascono da un'ottantina di righe in `triggerSound`. Come si descrive un suono a un browser, e chi lo calcola mentre JavaScript fa altro?

## Che cosa saprai fare

- Disegnare il grafo di nodi di un suono e leggerlo nel codice.
- Calcolare il valore di un parametro automatizzato in un istante qualsiasi, con rampe lineari ed esponenziali.
- Spiegare perché una rampa esponenziale non può arrivare a zero, e chiudere un suono senza schiocchi.
- Ricostruire cassa, rullante, piatto e battito di mani partendo da oscillatori, rumore, filtri e inviluppi.
- Avviare un contesto audio rispettando la politica di riproduzione automatica dei browser.

## Il problema

Un suono digitale è una successione di numeri, i *campioni*, inviati alla scheda audio a ritmo costante: 48.000 al secondo è un valore comune. Se un campione non è pronto in tempo si sente un buco. Un thread che può restare occupato 200 ms, come quello descritto nel [modulo 02](02-eventi-event-loop-mvc.md), non può prendersi quell'impegno.

La Web Audio API divide quindi il lavoro. JavaScript descrive che cosa suonare, un thread separato calcola i campioni a gruppi di 128, detti *quanti di rendering*. A 48 kHz un quanto dura 2,67 ms. La descrizione ha due ingredienti: un grafo di nodi, che dice da dove passa il segnale, e un calendario di valori per i parametri, che dice come cambiano nel tempo.

## Il grafo e il contesto

Un `AudioContext` rappresenta il motore: possiede la frequenza di campionamento, un orologio (`currentTime`, in secondi) e un nodo finale, `destination`. I nodi si collegano con `connect`, e il segnale di più nodi collegati allo stesso ingresso si somma.

Il percorso di un colpo di cassa nella tappa 0 è questo:

```text title="esempio"
OscillatorNode -> GainNode (masterGain) -> AnalyserNode -> destination
```

Per il rullante due sorgenti confluiscono:

```text title="esempio"
AudioBufferSourceNode (rumore) -> GainNode (noiseGain) \
                                                        masterGain -> analyser -> destination
OscillatorNode (triangolare)   -> GainNode (oscGain)   /
```

A ogni colpo il codice crea nodi nuovi, ed è l'uso previsto. Le sorgenti sono monouso: una seconda `start()` sullo stesso oscillatore solleva `InvalidStateError`. Una volta fermate e senza più riferimenti, il browser le libera. Sono i nodi stabili, come l'analizzatore, a dover essere creati una volta sola.

### La politica di riproduzione automatica

Un contesto nasce nello stato `suspended`, e il browser può lasciarlo così finché l'utente non ha interagito con la pagina. In quello stato `currentTime` non avanza: programmare suoni non dà errori e non si sente niente finché il contesto non riprende. Il codice crea il contesto alla prima richiesta e prova a riprenderlo:

```js title="step0_vanilla/step0_vanilla/script.js"
  // Resume if suspended (required by browser autoplay policy)
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
```

La prima chiamata a `getAudioContext` arriva sempre da un gestore di clic, quindi la condizione è rispettata; quelle successive possono partire anche dal timer, attraverso `triggerSound`. Va notato che `resume()` restituisce una promessa: la ripresa non è immediata, e chi deve mostrare all'utente che l'audio è attivo dovrebbe attenderla o ascoltare l'evento `statechange`.

## AudioParam: un valore che ha un calendario

`gain.gain` e `osc.frequency` sono oggetti di tipo `AudioParam`. Si può assegnarne `value`, e il cambio è immediato, oppure si può compilare un elenco di eventi datati sull'orologio del contesto. Il thread audio legge l'elenco e calcola il valore, per i parametri di questi nodi, campione per campione.

`setValueAtTime(v, t)` impone il valore `v` all'istante `t`. Le rampe collegano due eventi. Chiamando V0 e T0 il valore e il tempo dell'evento *precedente*, V1 e T1 quelli della rampa, la specifica definisce:

```text title="esempio"
lineare:       v(t) = V0 + (V1 - V0) * (t - T0) / (T1 - T0)
esponenziale:  v(t) = V0 * (V1 / V0) ^ ((t - T0) / (T1 - T0))
```

La rampa parte dall'evento precedente, non dall'istante in cui viene chiamato il metodo. Quasi tutti gli errori con gli inviluppi nascono da questo dettaglio, e più avanti ne vedremo uno nel documento del corso.

### Un esempio svolto: la frequenza della cassa

```js title="step0_vanilla/step0_vanilla/script.js"
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(50, now + 0.15);
```

V0 è 150, V1 è 50, la durata 0,15 secondi, il rapporto un terzo.

| Tempo | Frazione | Esponenziale | Lineare, per confronto |
|---|---|---|---|
| 0 ms | 0 | 150,0 Hz | 150,0 Hz |
| 50 ms | 1/3 | 104,0 Hz | 116,7 Hz |
| 75 ms | 1/2 | 86,6 Hz | 100,0 Hz |
| 100 ms | 2/3 | 72,1 Hz | 83,3 Hz |
| 150 ms | 1 | 50,0 Hz | 50,0 Hz |

A metà tempo la rampa esponenziale passa per la media geometrica, la radice di 150 per 50. In tempi uguali il valore si moltiplica per lo stesso fattore, e poiché l'orecchio giudica le altezze per rapporti, la discesa suona uniforme. Quella lineare sembrerebbe lenta all'inizio e precipitosa alla fine.

### Perché l'esponenziale non arriva a zero

La formula contiene il rapporto V1/V0. Se V1 è zero, il rapporto è zero e il valore cadrebbe a zero appena dopo T0, senza alcuna curva: moltiplicando un numero positivo per un fattore positivo non si raggiunge mai lo zero. Per questo `exponentialRampToValueAtTime(0, t)` solleva un `RangeError`. Il problema esiste anche dall'altro capo: se V0 è zero, o se i due valori hanno segno opposto, la specifica prescrive che il parametro resti a V0 fino a T1 e lì salti a V1. Nessun errore, solo un attacco che non si sente finché non esplode.

La cassa risolve entrambi i casi:

```js title="step0_vanilla/step0_vanilla/script.js"
    masterGain.gain.setValueAtTime(0, now);
    masterGain.gain.linearRampToValueAtTime(0.9, now + 0.005);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
```

L'attacco parte da zero ed è lineare. La discesa parte da 0,9 e arriva a 0,001, che in decibel vale 20 · log10(0,001), cioè -60 dB: un valore di norma impercettibile accanto al resto. Il rapporto fra 0,9 e 0,001 è 900, circa 59 dB, percorsi in 345 ms. Una discesa esponenziale perde quindi gli stessi decibel in ogni millisecondo, e il guadagno si dimezza ogni 35 ms. A metà della discesa vale 0,03; una rampa lineare lì varrebbe ancora 0,45, e il colpo suonerebbe gonfio e poi troncato.

I 5 ms di attacco servono a evitare uno schiocco. Un salto istantaneo dell'ampiezza contiene energia a tutte le frequenze, e si sente come un clic. Nella cassa il rischio è attenuato, perché l'oscillatore parte da fase zero e il primo campione è comunque nullo: senza attacco resta un cambio brusco di pendenza, che aggiunge un po' di frequenze alte a un suono che non ne ha.

L'alternativa quando si vuole tendere a zero è `setTargetAtTime(0, inizio, tau)`, che si avvicina all'obiettivo riducendo la distanza di un fattore e (circa 2,718) ogni `tau` secondi. Dopo cinque costanti di tempo resta lo 0,7%. Non ha un istante di fine, quindi va seguita da uno `stop` o da un valore imposto.

<div data-demo="inviluppo"></div>

## Quattro strumenti da tre ingredienti

### Cassa

Una sinusoide che scende da 150 a 50 Hz con un inviluppo breve. La discesa rapida dell'altezza imita la membrana colpita, e la durata dell'ampiezza dà il corpo.

C'è una sottigliezza che il laboratorio fa toccare con mano. La fase di un oscillatore è la somma delle frequenze istantanee, non il prodotto della frequenza attuale per il tempo. In 150 ms la cassa compie 0,15 · (150 - 50) / ln 3 = 13,65 cicli. Chi scrivesse `Math.sin(2 * Math.PI * f(t) * t)` otterrebbe, alla fine, 50 · 0,15 = 7,5 cicli, e a metà strada un'altezza percepita diversa da quella voluta.

### Rullante

Rumore bianco più un tono triangolare a 180 Hz. Il rumore si ottiene riempiendo un buffer di numeri casuali:

```js title="step0_vanilla/step0_vanilla/script.js"
    var bufLen = c.sampleRate * 0.15;
    var noiseBuffer = c.createBuffer(1, bufLen, c.sampleRate);
    var data = noiseBuffer.getChannelData(0);
    for (var i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1);
```

Il tono si spegne in 60 ms e il rumore in 180: il primo dà il colpo sulla pelle, il secondo la cordiera. A 48 kHz sono 7.200 numeri casuali a ogni colpo, calcolati sul thread principale. Un buffer generato una volta e riusato da molte sorgenti costerebbe meno: a essere monouso è la sorgente, il buffer no.

### Piatto

Lo stesso rumore, 50 ms, attraverso un filtro passa-alto a 7.000 Hz. Il filtro toglie il corpo e lascia il fruscio metallico. Senza, si sentirebbe un rullante molto corto.

### Battito di mani

Tre raffiche di rumore distanziate di 12 ms, filtrate attorno a 1.200 Hz. L'orecchio non le separa come eventi distinti ma ne percepisce la grana, simile a quella di più mani non perfettamente insieme. Qui si vede l'utilità delle date: le tre raffiche si programmano nello stesso istante di codice, con `start(now + clapOffset)`, e il motore le colloca al campione giusto.

## Oltre la sintesi: segnali di controllo e registrazioni

Un `AudioParam` accetta anche un segnale. Collegando un oscillatore lento, detto LFO[^lfo], al guadagno di un altro nodo, i suoi campioni si sommano al valore del parametro. Con `gain` a 1 e un LFO di ampiezza 1 il guadagno oscilla fra 0 e 2, e l'uscita raggiunge il doppio del fondo scala. Serve un nodo che ne regoli la profondità:

```js title="esempio"
volume.gain.value = 0.5;
profondita.gain.value = 0.3; // il volume va da 0,2 a 0,8
lfo.connect(profondita).connect(volume.gain);
```

Modulare l'ampiezza produce un *tremolo*; il *vibrato* si ottiene collegando l'LFO a `osc.frequency`, dove la profondità è in hertz.

Se il colpo è registrato, il file si scarica e si decodifica una volta, poi ogni colpo crea una sorgente nuova:

```js title="esempio"
const risposta = await fetch('cassa.wav');
const buffer = await ctx.decodeAudioData(await risposta.arrayBuffer());
```

`playbackRate` cambia insieme altezza e durata: a 2 il suono sale di un'ottava e dura la metà. Per salire di n semitoni vale 2^(n/12).

## Guardare il segnale: AnalyserNode

L'analizzatore lascia passare il segnale immutato e conserva gli ultimi campioni. La tappa 0 lo mette fra tutti gli strumenti e l'uscita, e a ogni fotogramma ne copia i valori:

```js title="step0_vanilla/step0_vanilla/script.js"
  analyser.getByteTimeDomainData(analyserBuffer);
```

Ogni campione x diventa un intero, la parte intera di 128 · (1 + x), limitato fra 0 e 255. Il silenzio vale 128, un picco positivo a 0,5 vale 192, uno negativo a -0,5 vale 64. La lettura avviene quando il browser disegna: a 60 Hz un fotogramma ogni 16,7 ms, mentre la finestra di 1.024 campioni a 48 kHz ne copre 21,3. È uno strumento per guardare; per misurare con precisione serve `getFloatTimeDomainData`, che non arrotonda.

## Che cosa correggere nella tappa originale

Il documento, al paragrafo 6.2, spegne una nota così:

```js title="esempio dal documento del corso, paragrafo 6.2"
var g = gates[freq];
g.gain.linearRampToValueAtTime(0, context.currentTime + 0.6);
```

La rampa parte dall'evento precedente, che è la fine dell'attacco, 10 ms dopo l'inizio della nota. Se il tasto resta premuto 2 secondi, la rampa va da 1 a 0 fra 0,01 e 2,6: al momento del rilascio il valore calcolato è 1 - 1,99 / 2,59 = 0,23. Il volume, che fino a un campione prima era 1, salta a 0,23 e si sente uno schiocco. Riprodotto con un `OfflineAudioContext` in Chrome 156, il guadagno passa da 1 a 0,23. Per lo stesso motivo è imprecisa la frase del paragrafo 6.1 secondo cui la transizione parte "dal valore corrente". La correzione fissa un punto di partenza, e provata allo stesso modo elimina il salto:

```js title="esempio"
const ora = context.currentTime;
g.gain.cancelScheduledValues(ora);
g.gain.setValueAtTime(g.gain.value, ora);
g.gain.linearRampToValueAtTime(0, ora + 0.6);
osc.stop(ora + 0.6);
```

L'ultima riga manca del tutto nel documento: l'oscillatore continua a girare in silenzio, e ogni nota suonata ne lascia uno. Serve quindi conservare in `gates` anche l'oscillatore.

Il battito di mani è troncato. Ogni raffica usa un buffer di 40 ms (`script.js:306`), ma il suo inviluppo dura 100 ms (`script.js:321`). Quando il buffer finisce il guadagno è ancora 0,5 · 0,002^0,4 = 0,042, circa 22 dB sotto l'inizio: la coda viene tagliata invece di spegnersi. Lo stesso accade nel rullante, buffer di 150 ms e inviluppo di 180 (`script.js:245`, `script.js:255`), ma lì il taglio avviene 48 dB sotto l'inizio e difficilmente si nota. Il commento in testa alla funzione promette un "leggero riverbero" (`script.js:210`), che nel codice non esiste.

Il rullante può superare il fondo scala. Rumore fino a 0,8 e tono fino a 0,5 si sommano in `masterGain`, che vale 1 (`script.js:254`, `script.js:261`, `script.js:268`). Il massimo teorico è 1,19, dopo 1,4 ms. Ripetendo la sintesi fuori linea 200 volte, 197 colpi hanno superato 1 in almeno un campione. L'eccesso viene tagliato all'uscita, e suoni sovrapposti peggiorano la situazione. Basta un guadagno generale più basso, oppure un `DynamicsCompressorNode` prima dell'uscita.

L'oscilloscopio mostra mezza finestra, e capovolta. `analyserBuffer` è lungo `frequencyBinCount` (`script.js:189`), cioè 512, la misura giusta per lo spettro; i campioni nel tempo sono `fftSize`, 1.024. I restanti vengono scartati, e quelli conservati sono i più vecchi: 10,7 ms a 48 kHz, meno di un periodo della cassa a 50 Hz. Inoltre sul canvas la y cresce verso il basso, quindi la formula a `script.js:532` disegna in basso i valori positivi. Per una forma d'onda quasi simmetrica non si nota, per una impulsiva sì.

La spia "Web Audio API active" si accende subito dopo la creazione del contesto (`script.js:192`), prima di sapere se la ripresa è riuscita.

Infine, i nomi dei canali non corrispondono ai suoni. `INSTRUMENT_NAMES` elenca sedici strumenti (`script.js:9`), ma il suono dipende dal gruppo di quattro a cui appartiene lo step, `Math.floor(stepIdx / 4)` (`script.js:221`). Il canale "SNARE" è il secondo step e suona una cassa. Ne segue anche un limite musicale: la cassa può cadere solo sui primi quattro passi, il rullante solo sui quattro seguenti, e due strumenti non possono mai suonare insieme. È una fila di sedici caselle, mentre una drum machine ha una fila per strumento.

## Esperimento guidato

Apri la tappa 0 e premi `PLAY` una volta, poi `STOP`: il contesto ora esiste. I comandi vanno nella console.

1. Ascolta i quattro suoni: `triggerSound(0)`, `triggerSound(4)`, `triggerSound(8)`, `triggerSound(12)`. Poi `triggerSound(1)`: sotto l'etichetta "SNARE" senti la cassa.
2. Confronta le due discese. Il primo frammento suona un tono di 110 Hz con coda esponenziale; sostituisci l'ultima rampa con `linearRampToValueAtTime(0, t + 0.6)` e riascolta. La seconda versione sembra più lunga e finisce di colpo, a parità di durata.

```js title="esempio"
const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t = audioCtx.currentTime;
o.frequency.value = 110;
g.gain.setValueAtTime(0, t);
g.gain.linearRampToValueAtTime(0.6, t + 0.005);
g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
o.connect(g).connect(audioCtx.destination);
o.start(t); o.stop(t + 0.65);
```

3. Provoca l'errore: `audioCtx.createGain().gain.exponentialRampToValueAtTime(0, 1)`. Il messaggio cita un intervallo minuscolo attorno allo zero: sono i valori che nei numeri a 32 bit si confondono con esso.
4. Osserva l'orologio. Scrivi `audioCtx.currentTime` più volte: avanza anche a macchina ferma. Poi `audioCtx.suspend()` e ripeti: è fermo. Con `audioCtx.resume()` riparte da dove era.
5. Verifica la finestra dell'analizzatore: `analyser.fftSize` e `analyserBuffer.length` danno 1024 e 512. Assegna `analyserBuffer = new Uint8Array(analyser.fftSize)` e suona una cassa: la traccia copre ora il doppio del tempo.

## Errori frequenti

Chiamare una rampa senza un `setValueAtTime` che la preceda. La partenza diventa l'evento precedente, qualunque sia, e il risultato cambia con la storia del nodo.

Mescolare le unità. `currentTime` è in secondi, `performance.now()` e `setTimeout` in millisecondi. `start(now + 100)` programma un suono fra un minuto e quaranta.

Fermare la sorgente prima che l'inviluppo sia sceso. Lo `stop` taglia l'onda dove si trova, e uno schiocco è quasi certo.

Creare un `AudioContext` per ogni suono. Ogni contesto apre un'uscita audio e ha un proprio orologio: due contesti non sono sincronizzati, e i browser possono limitarne il numero.

Regolare la rampa esponenziale verso valori piccolissimi per "essere sicuri". Con arrivo a 0,000001 la stessa durata copre il doppio dei decibel, quindi il suono scende più in fretta e appare più corto.

Collegare l'oscillatore sia al guadagno sia a `destination`. I due percorsi si sommano, e il segnale diretto ignora l'inviluppo: la nota non si spegne mai. Provato fuori linea, con il guadagno a zero l'uscita vale ancora 1.

## Laboratorio

In `laboratori/03-inviluppi-campioni/` scrivi il calcolo che fa il motore audio. Prima le due rampe secondo le formule della specifica, compresi i casi con lo zero; poi il valore di un'automazione composta da più eventi; infine un oscillatore con frequenza e guadagno variabili, che produce i campioni della cassa. Una prova conta i cicli per distinguere la fase integrata da quella sbagliata. Dalla cartella `corso/`, in PowerShell:

```powershell
node --test laboratori/03-inviluppi-campioni/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/03-inviluppi-campioni/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Per l'esercizio 3 comincia dal trovare l'ultimo evento già avvenuto, e guarda poi il tipo di quello successivo: è il successivo a dire come ci si arriva.

## Domande di verifica

1. Un guadagno va da 0,8 a 0,002 con una rampa esponenziale di 400 ms. Quanto vale dopo 200 ms?

<details><summary>Risposta</summary>

La radice di 0,8 · 0,002, cioè di 0,0016: 0,04. A metà tempo si trova sempre la media geometrica degli estremi.

</details>

2. Che cosa si sente con `setValueAtTime(0, t)` seguito da `exponentialRampToValueAtTime(1, t + 0.5)` su un tono?

<details><summary>Risposta</summary>

Mezzo secondo di silenzio e poi il tono a volume pieno, di colpo e con uno schiocco. Con V0 uguale a zero il valore resta zero fino alla fine della rampa. Si parte da un valore piccolo, come 0,001, oppure si usa una rampa lineare.

</details>

3. Perché `triggerSound` può creare un oscillatore a ogni colpo senza riempire la memoria, mentre la polifonia del documento la riempie?

<details><summary>Risposta</summary>

Ogni oscillatore della tappa 0 riceve subito uno `stop` programmato; quando si ferma e nessuno lo riferisce più, viene liberato. Nel documento `release` abbassa il volume e non ferma l'oscillatore, che resta attivo e collegato.

</details>

4. Quanti campioni contiene un quanto di rendering, quanto dura a 44,1 kHz, e perché interessa a chi programma i suoni?

<details><summary>Risposta</summary>

128 campioni, cioè 2,9 ms. `currentTime` avanza per quanti, quindi due letture ravvicinate possono dare lo stesso numero. Gli istanti passati a `start` hanno invece la precisione del campione: conviene calcolarli, e non rileggere l'orologio per ogni evento.

</details>

5. Perché la rampa lineare è adatta a un attacco di 5 ms e l'esponenziale a una coda di 350?

<details><summary>Risposta</summary>

L'attacco parte da zero, dove l'esponenziale non è utilizzabile, e in 5 ms la forma della curva è poco percepibile. Nella coda l'orecchio giudica il livello in decibel, e una discesa esponenziale perde decibel a ritmo costante, come fa gran parte dei suoni percussivi reali.

</details>

## Limite e passo successivo

Ogni suono di questo modulo comincia da `var now = c.currentTime`: suona adesso, qualunque momento sia "adesso" quando il timer riesce a chiamare la funzione. Dentro un colpo la precisione è quella del campione; fra un colpo e l'altro è quella di `setInterval`, che non promette niente. Il [modulo 04](04-il-tempo-musicale.md) misura quanto vale la differenza e la elimina.

## Fonti

- [W3C, Web Audio API, AudioParam e metodi di automazione](https://www.w3.org/TR/webaudio-1.0/)
- [W3C, Web Audio API 1.1, bozza di lavoro](https://www.w3.org/TR/webaudio/)
- [MDN, AudioParam](https://developer.mozilla.org/en-US/docs/Web/API/AudioParam)
- [MDN, AnalyserNode](https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode)
- [MDN, decodeAudioData](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData)
- [MDN, buone pratiche con Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)
- [MDN, tecniche avanzate di sintesi e sequenza](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Advanced_techniques)

[^lfo]: Low Frequency Oscillator, oscillatore a bassa frequenza usato come segnale di controllo.
