---
titolo: AMD, le dipendenze dichiarate
parte: II Moduli
tappa: 2
durata: 110
prerequisiti: [2, 5]
covers-paths:
  - step2_amd_requirejs/step2_amd_requirejs/index.html
  - step2_amd_requirejs/step2_amd_requirejs/js/main.js
  - step2_amd_requirejs/step2_amd_requirejs/js/modules/config.js
  - step2_amd_requirejs/step2_amd_requirejs/js/modules/model.js
  - step2_amd_requirejs/step2_amd_requirejs/js/modules/audio.js
  - step2_amd_requirejs/step2_amd_requirejs/js/modules/ui.js
---

# 6. AMD, le dipendenze dichiarate

Se ogni modulo dicesse di che cosa ha bisogno, chi potrebbe calcolare l'ordine di esecuzione al posto nostro, e a quale prezzo? La tappa 2 risponde con AMD[^amd] e RequireJS. Il modulo separa tre operazioni che spesso si confondono: scoprire un grafo, scaricarne i file ed eseguirli. Ognuna ha un ordine diverso, e la differenza fra questi ordini spiega sia l'eleganza della soluzione sia il suo costo.

[^amd]: Asynchronous Module Definition, una specifica per moduli JavaScript con dipendenze dichiarate e caricamento asincrono.

## Che cosa saprai fare

- Rappresentare un programma come grafo orientato e ricavarne un ordine di esecuzione valido.
- Eseguire a mano l'ordinamento topologico in profondità e riconoscere un ciclo.
- Descrivere che cosa accade fra `define`, `require` e l'esecuzione della fabbrica.
- Contare le ondate di richieste di un caricatore che scopre le dipendenze un file alla volta.
- Distinguere una dipendenza iniettata da una presa da un nome globale.

## Il problema

Il modulo 05 si è chiuso su un elenco scritto a mano. I quattro moduli della tappa 1 devono essere eseguiti in un ordine compatibile con le loro dipendenze, ma l'unico posto in cui quell'ordine si trova è la sequenza degli script. Le dipendenze vere sono poche: Model usa Config; UI usa Config, Model e Audio. La sequenza Config, Model, Audio, UI le rispetta, ma aggiunge un'informazione falsa, cioè che Audio venga dopo Model per qualche motivo.

Con quattro file si vive bene. Con cento, chi aggiunge un modulo deve capire dove inserirlo leggendo il codice di tutti gli altri, e chi ne toglie uno non sa se qualcuno ne avesse bisogno. Un elenco totale va aggiornato a ogni modifica di una relazione parziale.

La soluzione è scrivere le relazioni accanto al codice che le possiede e far calcolare l'elenco a un programma. Servono un modo per dichiararle, un algoritmo per ordinarle e un caricatore che ottenga i file.

## Il grafo e il suo ordine

I moduli sono i nodi di un grafo orientato e ogni dipendenza è un arco da chi usa a chi è usato. Per la tappa 2 gli archi sono sei, compreso quello dell'ingresso:

| Modulo | Dipendenze dichiarate |
|---|---|
| main | ui |
| ui | config, model, audio |
| model | config |
| audio | config |
| config | nessuna |

Un *ordinamento topologico* è una sequenza in cui ogni nodo compare dopo tutte le sue dipendenze. Può non essere unico: `config, model, audio, ui, main` e `config, audio, model, ui, main` sono entrambi corretti, ed è proprio la libertà che l'elenco di script nascondeva.

L'algoritmo più breve è una visita in profondità con inserimento in uscita. Per visitare un nodo si visitano prima le sue dipendenze, poi lo si aggiunge alla sequenza; un nodo già aggiunto si salta. Seguiamolo a partire da `main`.

1. Entro in `main`, la cui prima dipendenza è `ui`.
2. Entro in `ui`, la cui prima dipendenza è `config`.
3. Entro in `config`: non ha dipendenze, quindi lo aggiungo. Sequenza: config.
4. Torno in `ui` e passo a `model`. La sua dipendenza `config` c'è già, quindi aggiungo `model`. Sequenza: config, model.
5. Torno in `ui` e passo ad `audio`. Stesso ragionamento. Sequenza: config, model, audio.
6. Le dipendenze di `ui` sono finite: aggiungo `ui`, poi `main`.

Ogni nodo viene completato una volta e ogni arco viene percorso una volta, quindi il lavoro cresce come la somma di nodi e archi.

Se il grafo contiene un ciclo, nessun ordinamento esiste: in `a -> b -> a` ciascuno dovrebbe precedere l'altro. La visita se ne accorge se distingue tre stati. Un nodo mai visto si visita; un nodo completato si salta; un nodo *in corso*, cioè presente nel percorso che dall'ingresso porta qui, chiude un ciclo. Due soli stati non bastano: `config` viene incontrato più volte da `ui`, `model` e `audio`, ma è già completato e non c'è alcun ciclo. Quando un ciclo esiste, il percorso dal punto in cui il nodo era già comparso fino a quello attuale è esattamente il messaggio d'errore utile da mostrare.

## define, require e la fabbrica

In AMD un modulo si registra con `define`, passando l'elenco delle dipendenze e una funzione detta *fabbrica*.

```js title="step2_amd_requirejs/step2_amd_requirejs/js/modules/model.js"
define(['config'], function(Config) {
  'use strict';

  /* ── Stato privato ────────────────────────────────────────────────────────── */
  var _steps       = Array(Config.STEP_COUNT).fill(false);
```

Il confronto con la tappa 1 mostra quanto poco sia cambiato nel testo e quanto nel significato. La funzione è la stessa, il parametro `Config` anche, la closure protegge le stesse variabili. Ma la tappa 1 invocava la funzione sul posto, con valori letti in quell'istante; qui la funzione viene consegnata, non chiamata, insieme ai nomi di ciò che le serve. Chi la riceve può aspettare che i valori esistano. È un esempio di *inversione del controllo*: non è il modulo a decidere quando essere costruito.

L'elenco è un array di stringhe, quindi un dato. Un programma può leggerlo prima di eseguire la fabbrica, ed è ciò che rende possibile calcolare il grafo. I valori arrivano come argomenti nello stesso ordine dei nomi: è l'*iniezione delle dipendenze* nella sua forma più semplice, il passaggio di parametri.

L'ingresso usa `require`, che ha la stessa forma ma non definisce nulla: chiede dei moduli ed esegue una funzione quando sono pronti.

```js title="step2_amd_requirejs/step2_amd_requirejs/js/main.js"
require(['ui'], function(UI) {
  UI.init();
});
```

Il nome `'ui'` non è un percorso. La configurazione traduce i nomi in indirizzi, a partire da `baseUrl`:

```js title="step2_amd_requirejs/step2_amd_requirejs/js/main.js"
requirejs.config({
  baseUrl: 'js',
  // ...
  paths: {
    config: 'modules/config',
    model:  'modules/model',
    audio:  'modules/audio',
    ui:     'modules/ui'
  }
});
```

Separare l'identità dalla posizione permette di spostare un file cambiando una riga, e di sostituire un modulo in una prova facendo puntare lo stesso nome a un file finto. Nota che i file della tappa non scrivono il proprio nome in `define`: sono moduli *anonimi*, e RequireJS assegna loro il nome con cui li ha richiesti.

Ogni fabbrica viene eseguita una volta. Il risultato resta in un registro interno e chi chiede di nuovo `model` riceve lo stesso oggetto. È essenziale: `ui` e un eventuale secondo modulo che usasse `model` devono vedere lo stesso stato.

## Dal grafo alla rete: la cascata

Nel laboratorio il grafo è un oggetto già pronto. Nel browser no: per sapere che `ui` dipende da `config` bisogna prima scaricare ed eseguire `ui.js`, perché l'elenco è scritto lì dentro. Il caricatore procede quindi per *ondate*: ogni file ricevuto rivela le richieste successive.

Per ciascun modulo mancante RequireJS inserisce nel documento un elemento `<script>` asincrono. Quando il file arriva ed esegue `define`, il caricatore registra la fabbrica, legge l'elenco, chiede ciò che non ha ancora chiesto e conta quante dipendenze mancano. Quando il conto arriva a zero, esegue la fabbrica.

L'ordine di scaricamento e quello di esecuzione sono quindi quasi opposti. Ho servito la cartella con un server locale e ho letto i tempi con l'API Performance del browser, in una sola visita.

| File | Avvio (ms) | Fine (ms) | Ondata |
|---|---:|---:|---:|
| require.min.js | 36 | 198 | 1 |
| main.js | 294 | 302 | 2 |
| ui.js | 320 | 331 | 3 |
| config.js | 369 | 379 | 4 |
| model.js | 370 | 383 | 4 |
| audio.js | 370 | 385 | 4 |

I millisecondi dicono poco, perché tutto tranne la prima riga arriva da 127.0.0.1. Conta la forma: `ui.js` viene scaricato prima di `config.js`, ma la sua fabbrica viene eseguita dopo. I tre file dell'ultima ondata partono insieme, perché l'array di `ui` li nomina tutti; quando `model.js` arriva e chiede `config`, la richiesta è già in corso e non viene ripetuta.

Un calcolo aiuta a vedere il costo. Se ogni andata e ritorno verso il server richiede 100 ms, e trascuriamo tutto il resto, quattro ondate in sequenza costano 400 ms anche con banda infinita. Un solo file con lo stesso codice ne costa 100. È un modello e non una misura, ma isola la variabile giusta: il ritardo cresce con la *profondità* del grafo, mentre i file della stessa ondata si sovrappongono. HTTP/2 permette molte richieste contemporanee sulla stessa connessione e quindi riduce il costo della larghezza; non può anticipare la richiesta di un file di cui nessuno conosce ancora l'esistenza.

Le vie d'uscita sono due. Si può comunicare il grafo in anticipo, elencando tutti i file da scaricare subito; oppure si può percorrere il grafo prima della pubblicazione e unire i file. RequireJS offre la seconda con il suo ottimizzatore `r.js`. Il modulo 07 costruisce la stessa idea da zero.

## I cicli e come se ne esce

Due moduli che si dichiarano a vicenda non hanno un ordine valido. RequireJS non si blocca: esegue una delle due fabbriche passando `undefined` al posto della dipendenza non ancora disponibile. Il sintomo ricorda quello della tappa 1, un `undefined` ricevuto al caricamento e usato più tardi.

La documentazione propone due rimedi: chiedere il modulo in ritardo, con `require` dentro la funzione che lo usa, oppure riempire un oggetto `exports` creato in anticipo, così che l'altro modulo ne abbia almeno il riferimento. Entrambi funzionano se nessuno dei due usa l'altro mentre viene costruito.

Spesso un ciclo segnala una responsabilità messa nel posto sbagliato. Se il modello dovesse avvisare l'interfaccia dei cambiamenti e per questo dichiarasse `ui`, nascerebbe `ui -> model -> ui`. La soluzione non è un trucco del caricatore: il modello espone una funzione `osserva` e l'interfaccia vi si registra, come nel laboratorio 05. L'informazione viaggia in entrambi i sensi, la dipendenza in uno solo.

## Che cosa correggere nella tappa originale

La tappa funziona quando la rete raggiunge la CDN[^cdn]: servita in locale, mostra i 16 passi. Alcune spiegazioni nei commenti però non reggono al confronto con il codice.

[^cdn]: Content Delivery Network, rete di server che distribuisce copie di file statici.

Il commento iniziale di `audio.js` dice che il modulo dipende da `config` "per i nomi dei tipi di suono". Alla riga 12 la dipendenza è dichiarata, ma `Config` non compare in nessun'altra riga del file. È un arco superfluo: nella tappa 1 la IIFE di Audio non riceveva argomenti. Dichiarare le dipendenze non garantisce che siano vere, e nessuno strumento della tappa confronta l'elenco con l'uso. Anche `SOUND_COLOR_HINT`, in `config.js` alle righe 44-51, non viene letto da nessuno.

Il commento di `ui.js`, alle righe 12-14, sostiene che nella tappa 1 l'interfaccia chiamasse `DrumMachine.Model.toggleStep(i)`. Usava già un parametro `Model`: la novità di AMD non è l'iniezione, che c'era, ma il fatto che l'elenco sia leggibile da un programma e che la chiamata sia rimandata.

Il README afferma che RequireJS garantisce che i file "siano caricati prima di eseguire la factory", ed è corretto. Il pannello nella pagina parla invece di caricare "i file nell'ordine corretto": come mostra la tabella, l'ordine garantito è quello di esecuzione delle fabbriche.

"Non esistono variabili globali" vale per i moduli dell'applicazione. Il caricatore ne introduce tre, `define`, `require` e `requirejs`, e attraverso di esse i moduli già caricati restano raggiungibili: `require('model').toggleStep(1)` funziona dalla console. Lo stato non è più in `window`, ma non è nemmeno inaccessibile.

C'è infine una dipendenza non dichiarata. `main.js` chiama `UI.init()` appena i moduli sono pronti, e `init` cerca `#tunes` e `#bar`. RequireJS aspetta i moduli, non il documento. Lo script sta in `<head>` e i file vengono scaricati in modo asincrono, quindi di solito il corpo della pagina è già stato analizzato; è però una gara vinta e non una garanzia. Si chiude attendendo `DOMContentLoaded` se `document.readyState` vale `'loading'`, oppure con il plugin `domReady` di RequireJS.

Lo script della CDN è caricato senza l'attributo `integrity`. Con esso il browser confronterebbe un'impronta crittografica del file ricevuto con quella attesa e rifiuterebbe una versione alterata. Una dipendenza remota aggiunge anche un punto di guasto: senza rete la pagina resta vuota.

## Esperimento guidato

Copia la tappa e servila in locale. Serve Python, oppure un qualunque server statico.

```powershell title="esempio"
Copy-Item -Recurse step2_amd_requirejs\step2_amd_requirejs $env:TEMP\tappa2
Set-Location $env:TEMP\tappa2
python -m http.server 8080 --bind 127.0.0.1
```

1. Apri `http://127.0.0.1:8080/` con il pannello Rete aperto e filtrato sugli script. Riconosci le quattro ondate della tabella guardando la colonna della cascata e quella dell'iniziatore, che indica chi ha provocato ogni richiesta.

2. Imposta una velocità di rete ridotta e ricarica. Gli intervalli fra un'ondata e l'altra si allargano, mentre i tre file finali restano sovrapposti. Hai separato l'effetto della latenza da quello del numero di file.

3. Aggiungi `console.log('fabbrica config')` all'inizio della fabbrica in `config.js`, e una riga analoga negli altri tre moduli. L'ordine dei messaggi è un ordinamento topologico: `config` per primo e `ui` per ultimo, al contrario dello scaricamento. Fra `model` e `audio` non contare su un ordine preciso.

4. In `js/modules/model.js` cambia `['config']` in `['confg']`. In console compare `Script error for "confg", needed by: model`, con il modulo mancante e chi lo richiede. Confrontalo con la tappa 1, dove lo stesso sbaglio produceva una proprietà letta da `undefined`. Poi ripristina.

5. Crea un ciclo: in `model.js` dichiara `define(['config', 'ui'], function(Config, UI) {` e aggiungi `console.log('UI vale', UI)` nel corpo della fabbrica. Il messaggio dice `UI vale undefined`: la fabbrica di `model` viene eseguita per prima, quando `ui` non esiste ancora. La pagina continua a funzionare solo perché `model` non usa mai quel parametro. Ripristina.

6. Dalla console esegui `require(['model'], function (M) { M.toggleStep(1); })` e poi clicca Mute due volte, così l'interfaccia si ridisegna. Il passo 2 risulta acceso: hai ricevuto lo stesso modello usato dalla pagina.

## Errori frequenti

Sbagliare la corrispondenza fra nomi e parametri. `define(['model', 'config'], function (Config, Model) {...})` è sintatticamente corretto e scambia i due moduli. L'associazione è per posizione, e con elenchi lunghi il rischio è concreto.

Usare il valore restituito da `require([...], callback)`. La chiamata termina prima che i moduli siano disponibili; il risultato esiste solo dentro la callback. È lo stesso meccanismo degli eventi del modulo 02.

Dichiarare tutto "per sicurezza". Ogni arco superfluo può aggiungere una richiesta, un'ondata o un ciclo, e rende il grafo meno utile a chi lo legge.

Confondere caricato ed eseguito. Un file arrivato ha registrato la propria fabbrica; il modulo esiste solo quando la fabbrica è stata chiamata con tutte le dipendenze pronte.

Credere che un rombo sia un ciclo. Se `b` e `c` dipendono entrambi da `d`, `d` viene incontrato due volte ma completato una. Un rilevatore che tiene un solo insieme di "già visti" segnala cicli inesistenti, oppure non ne trova di reali.

## Laboratorio

In `laboratori/06-mini-amd/` costruisci il nucleo di un caricatore, senza rete. Prima `ordineTopologico`, che deve anche nominare la dipendenza mancante e il ciclo esatto, poi `ondate`, che simula la scoperta progressiva e restituisce la profondità del grafo. Nel secondo esercizio scrivi `define` e `require`: le definizioni arrivano in ordine qualsiasi, le fabbriche vengono eseguite una volta e soltanto se servono.

```powershell title="esempio"
node --test laboratori/06-mini-amd/prova.test.mjs
```

```powershell title="esempio"
$env:SOLUZIONE=1; node --test laboratori/06-mini-amd/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Un indizio per la cache: controllare se il valore registrato è vero non basta, perché un modulo che serve solo per i suoi effetti può restituire `undefined`. Bisogna distinguere "non ancora eseguito" da "eseguito senza risultato".

Il laboratorio semplifica un punto. Il tuo `require` richiede che tutte le definizioni siano già arrivate e chiama la callback subito; quello di RequireJS può attendere file ancora in viaggio, quindi non può scoprire l'intero grafo prima di cominciare.

## Domande di verifica

1. Perché `audio.js` non provoca un'ondata in più, pur dichiarando `config`?

<details><summary>Risposta</summary>

Perché `config` è già nell'elenco di `ui` e viene richiesto nella stessa ondata di `model` e `audio`. Quando `audio.js` arriva, la richiesta di `config` è già partita o completata. Se `ui` non lo dichiarasse, `config` verrebbe scoperto solo un'ondata dopo.

</details>

2. In un grafo con dieci moduli, quando si hanno due ondate e quando dieci?

<details><summary>Risposta</summary>

Due se l'ingresso dipende direttamente da tutti gli altri nove. Dieci se i moduli formano una catena, ciascuno con una sola dipendenza ancora sconosciuta. Il numero di file è lo stesso: cambia la distanza massima dall'ingresso.

</details>

3. Che cosa cambia fra la IIFE della tappa 1 e la fabbrica di AMD, visto che ricevono gli stessi parametri?

<details><summary>Risposta</summary>

Chi la chiama e quando. La IIFE si invoca da sola con valori letti in quell'istante; la fabbrica viene consegnata a un caricatore insieme ai nomi delle dipendenze e invocata quando tutte sono pronte.

</details>

4. Perché per riconoscere un ciclo servono tre stati e non due?

<details><summary>Risposta</summary>

Incontrare di nuovo un nodo completato è normale: due moduli condividono una dipendenza. Incontrare un nodo la cui visita è ancora aperta significa invece che dipende, direttamente o no, da se stesso. Con un solo segno "visto" i due casi sono indistinguibili.

</details>

5. L'elenco delle dipendenze di `audio.js` è sbagliato. Quale strumento potrebbe accorgersene?

<details><summary>Risposta</summary>

Un analizzatore statico che confronti i parametri della fabbrica con i nomi usati nel suo corpo, come fanno le regole sulle variabili inutilizzate. RequireJS non può: per lui l'elenco è la verità. Con gli import della tappa 4 il controllo diventa più facile, perché nome e uso stanno nella stessa grammatica.

</details>

## Limite e passo successivo

AMD ha reso il grafo esplicito, ma lo scopre nel momento peggiore, mentre l'utente aspetta. E chiede a ogni file di avvolgersi in una funzione con due elenchi da tenere allineati.

Entrambi i costi hanno la stessa origine: il caricamento avviene nel browser, dove leggere un file richiede tempo. Il [modulo 07](07-commonjs-bundle-test.md) sposta il lavoro sulla macchina di chi sviluppa. Lì i file sono sul disco, `require` può essere una normale funzione sincrona e il grafo si percorre una volta, prima della pubblicazione.

## Fonti

- [RequireJS, API](https://requirejs.org/docs/api.html)
- [RequireJS, ottimizzatore](https://requirejs.org/docs/optimization.html)
- [Specifica AMD](https://github.com/amdjs/amdjs-api/blob/master/AMD.md)
- [MDN, Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Subresource_Integrity)
- Misure della cascata: `corso/misure/tappe-3-4.md`
