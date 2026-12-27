---
titolo: CommonJS, il bundle e le prove
parte: II Moduli
tappa: 3
durata: 130
prerequisiti: [5, 6]
covers-paths:
  - step3_commonjs_browserify/step3_commonjs_browserify/package.json
  - step3_commonjs_browserify/step3_commonjs_browserify/index.html
  - step3_commonjs_browserify/step3_commonjs_browserify/src/index.js
  - step3_commonjs_browserify/step3_commonjs_browserify/src/modules/config.js
  - step3_commonjs_browserify/step3_commonjs_browserify/src/modules/model.js
  - step3_commonjs_browserify/step3_commonjs_browserify/src/modules/audio.js
  - step3_commonjs_browserify/step3_commonjs_browserify/src/modules/ui.js
  - step3_commonjs_browserify/step3_commonjs_browserify/test/model.test.js
---

# 7. CommonJS, il bundle e le prove

Come può una funzione sincrona, `require`, funzionare in un browser che riceve i file dalla rete? La risposta della tappa 3 è che non ci prova: un programma percorre il grafo in anticipo e produce un solo file, dentro il quale `require` è una ricerca in una tabella. Questo modulo costruisce quel meccanismo pezzo per pezzo, e poi sfrutta l'altra conseguenza di CommonJS: gli stessi moduli girano in Node, quindi si possono provare senza browser.

## Che cosa saprai fare

- Descrivere i passi di `require`: risoluzione, cache, esecuzione, restituzione.
- Spiegare perché `exports = {...}` non esporta nulla.
- Seguire un ciclo CommonJS e dire quali esportazioni sono visibili in ogni istante.
- Leggere un bundle e scriverne uno minimo.
- Individuare le dipendenze nascoste che impediscono di provare un modulo, e renderle parametri.

## Il problema

AMD ha lasciato due costi. Il grafo viene scoperto mentre l'utente aspetta, un'ondata alla volta; e ogni file deve avvolgere il proprio codice in una fabbrica con due elenchi paralleli.

CommonJS, il sistema di moduli adottato da Node, è più diretto: una dipendenza si chiede con una chiamata, dove serve, e il risultato è subito disponibile.

```js title="step3_commonjs_browserify/step3_commonjs_browserify/src/modules/model.js"
var Config = require('./config');

/* ── Stato privato ────────────────────────────────────────────────────────── */
var _steps       = Array(Config.STEP_COUNT).fill(false);
```

La semplicità poggia su un'ipotesi: ottenere un file è un'operazione che si può attendere senza danno. In Node il file sta sul disco e viene letto con una chiamata sincrona. Nel browser attendere la rete in modo sincrono bloccherebbe il thread principale, con esso il disegno della pagina e gli eventi. O si cambia la forma di `require`, come fa AMD, oppure si fa in modo che al momento della chiamata il codice sia già presente. Browserify sceglie la seconda strada.

## require è una funzione

In Node ogni file CommonJS viene avvolto in una funzione prima di essere eseguito. Concettualmente:

```js title="esempio"
(function (exports, require, module, __filename, __dirname) {
  // contenuto del file
});
```

Questo spiega da dove arrivano `module`, `exports` e `require`, che non sono variabili globali ma parametri. E spiega perché `_steps` è privata anche se sta al primo livello del file: è una variabile locale della funzione. È la IIFE del modulo 05, scritta dal sistema e non da noi.

Quando il codice esegue `require('./config')`, accadono quattro cose.

1. Risoluzione. La richiesta viene combinata con la cartella del file che la fa, si prova ad aggiungere l'estensione e si ottiene un percorso assoluto. La stessa stringa in due cartelle diverse indica file diversi.

2. Ricerca in cache. Se quel percorso è già stato caricato, si restituisce il suo `module.exports` e si finisce qui.

3. Registrazione ed esecuzione. Si crea un oggetto `module` con `exports` vuoto, lo si mette in cache, e solo dopo si esegue la funzione che avvolge il file.

4. Restituzione. Il valore della chiamata è `module.exports`, qualunque cosa sia diventato nel frattempo.

La cache rende `require` idempotente: la prima chiamata costa la lettura e l'esecuzione, le successive una ricerca. Ne deriva anche che un modulo con stato è un singolo oggetto condiviso. Nella tappa 3 `ui.js` e la prova unitaria, se girassero nello stesso processo, vedrebbero lo stesso modello.

La chiave è il percorso risolto, non il nome scritto. Se una voce viene tolta da `require.cache`, la chiamata successiva esegue di nuovo il file e produce un secondo modello, indipendente dal primo. L'ho verificato con i sorgenti della tappa: dopo `delete require.cache[...]` i due oggetti sono diversi, e chi aveva conservato il primo continua a usarlo. Lo stesso sdoppiamento avviene quando nell'albero di `node_modules` esistono due copie di una libreria.

## exports, module.exports e i cicli

All'inizio del modulo `exports` e `module.exports` indicano lo stesso oggetto. Il chiamante riceverà `module.exports`, quindi conta solo quale oggetto si trova lì alla fine.

| Istruzione | `module.exports` alla fine | Il chiamante riceve |
|---|---|---|
| `exports.a = 1` | l'oggetto iniziale, arricchito | `{ a: 1 }` |
| `module.exports = { a: 1 }` | un oggetto nuovo | `{ a: 1 }` |
| `exports = { a: 1 }` | l'oggetto iniziale, vuoto | `{}` |
| `exports.a = 0; module.exports = { a: 1 }` | un oggetto nuovo | `{ a: 1 }` |

La terza riga è l'errore classico. `exports` è un parametro: assegnargli un valore cambia la variabile locale e lascia intatto l'oggetto che `module` possiede. Con le closure già in mano non c'è nulla di speciale da ricordare.

Il passo 3 della sequenza precedente registra il modulo prima di eseguirlo, e quel dettaglio decide che cosa accade nei cicli.

```js title="esempio"
// a.js
exports.pronto = false;
const b = require('./b');
exports.pronto = true;

// b.js
const a = require('./a');
exports.vistoDaB = a.pronto;
```

Partendo da `a`: il modulo viene registrato con `exports` vuoto, imposta `pronto` a `false`, poi richiede `b`. `b` richiede `a`, che è in cache, e riceve subito l'oggetto parziale. In quell'istante `pronto` vale `false`, quindi `vistoDaB` vale `false`. `b` termina, l'esecuzione torna in `a`, e `pronto` diventa `true`: troppo tardi per il valore già copiato, ma visibile a chiunque legga `a.pronto` più avanti attraverso l'oggetto.

Il ciclo non blocca il programma, ma se `a` terminasse con `module.exports = {...}` le cose peggiorerebbero: `b` conserverebbe il vecchio oggetto iniziale, che nessuno riempirà più. In presenza di cicli è più sicuro aggiungere proprietà a `exports` che sostituirlo.

CommonJS copia inoltre i valori primitivi al momento dell'esportazione. `module.exports = { n: n }` consegna il numero di quell'istante. Il modello della tappa esporta funzioni, che leggono la variabile a ogni chiamata, e così evita il problema.

## Che cosa contiene un bundle

Browserify parte da `src/index.js`, lo analizza per trovare le chiamate a `require` con un argomento letterale, risolve ciascun percorso e ripete il lavoro sui file trovati. È la visita del grafo del modulo 06, fatta sul disco. Poi scrive un file con due parti: una tabella di funzioni, una per modulo, e una piccola `require` che le esegue.

Il bundle della tappa ha questa struttura, qui con i corpi omessi.

```js title="esempio"
(function () { /* la require in miniatura */ })()({
  1: [function (require, module, exports) { /* src/index.js */ }, { './modules/audio': 2, './modules/ui': 5 }],
  2: [function (require, module, exports) { /* audio.js */ }, {}],
  3: [function (require, module, exports) { /* config.js */ }, {}],
  4: [function (require, module, exports) { /* model.js */ }, { './config': 3 }],
  5: [function (require, module, exports) { /* ui.js */ }, { './config': 3, './model': 4 }]
}, {}, [1]);
```

Ogni voce contiene la funzione e una mappa che traduce le richieste relative di quel file in identificatori. La mappa è per modulo perché `'./config'` ha un significato diverso in ogni cartella. L'ultimo argomento elenca gli ingressi.

La `require` del bundle, riscritta in forma leggibile, è questa.

```js title="esempio"
var cache = {};

function carica(id) {
  if (cache[id]) return cache[id].exports;
  var module = cache[id] = { exports: {} };
  var funzione = moduli[id][0];
  var mappa = moduli[id][1];
  funzione.call(module.exports, function (richiesta) { return carica(mappa[richiesta]); }, module, module.exports);
  return module.exports;
}
```

Sono gli stessi quattro passi di Node, con la risoluzione anticipata: al suo posto resta una ricerca nella mappa. La chiamata è sincrona e non blocca nulla, perché tutto il codice è già arrivato.

Seguiamo l'avvio. Viene caricato 1, che chiede `./modules/ui`, cioè 5. Il 5 chiede 3, che viene eseguito e messo in cache, poi 4. Il 4 chiede 3 e lo trova in cache. Completati 4 e 5, il controllo torna a 1, che chiede 2. L'ordine di completamento è config, model, ui, audio, index: un ordinamento topologico, ma ottenuto durante l'esecuzione dalle chiamate annidate. I moduli nel file non sono in quell'ordine, e non occorre che lo siano.

Il limite è nella parola letterale. `require('./suoni/' + nome)` è una chiamata lecita in Node, ma un analizzatore non conosce `nome` e non può includere il file. Il bundle si costruisce senza proteste e fallisce quando esegue quella riga.

## Provare senza un browser

Il modello dipende solo dalla configurazione, ed entrambi sono file che Node sa eseguire. La prova della tappa non usa alcuna libreria oltre ad `assert`.

```js title="step3_commonjs_browserify/step3_commonjs_browserify/test/model.test.js"
function test(description, fn) {
  try {
    Model.reset(); /* pulisce lo stato prima di ogni test */
    fn();
```

`Model.reset()` esiste perché il modulo è un singleton: le prove condividono lo stesso stato e senza azzeramento il risultato di una dipenderebbe da quelle precedenti. Il metodo è entrato nell'API pubblica per servire le prove. Una fabbrica, `creaModello()`, permetterebbe a ogni prova di averne uno nuovo e renderebbe `reset` superfluo; è la strada del laboratorio 05.

L'audio è un caso diverso: usa `AudioContext`, che in Node non esiste. La tappa non fa importare l'audio all'interfaccia, lo passa come argomento.

```js title="step3_commonjs_browserify/step3_commonjs_browserify/src/index.js"
document.addEventListener('DOMContentLoaded', function() {
  UI.init(Audio);
});
```

È di nuovo iniezione delle dipendenze: il modulo riceve ciò che usa invece di procurarselo. Il punto in cui si sceglie l'implementazione vera, qui `index.js`, si chiama *radice di composizione*. Una prova può passare un oggetto con `trigger` e registrare le chiamate.

L'iniezione della tappa però è parziale. `ui.js` importa ancora direttamente il modello e soprattutto usa `document`, `setInterval` e `requestAnimationFrame` come nomi globali. Un nome globale è una dipendenza non dichiarata, esattamente come nella tappa 1. Chiamare `UI.init({})` in Node produce `ReferenceError: document is not defined`: l'audio è stato sostituito, il resto no.

La cura non è simulare un browser intero, ma separare. Ciò che la macchina decide, cioè quando avanzare, se suonare e quale suono, è logica pura che ha bisogno di un modello, un oggetto audio e un modo per ripetere un'azione. Se anche quest'ultimo è un parametro, la prova può far battere il tempo a comando: niente attese reali, e risultati sempre uguali. Il secondo esercizio del laboratorio estrae questa parte.

## Che cosa correggere nella tappa originale

Il README, alla riga 5, dice che `dist/bundle.js` è già compilato e invita ad aprire `index.html`; `package.json` lo ripete alla riga 19. La cartella `dist` non c'è: la pagina mostra solo la cornice statica e la console segnala il file mancante. Bisogna prima eseguire `npm install` e `npm run build`, che crea anche la cartella. In `corso/tappe-riparate/step3_commonjs_browserify/` c'è una copia con il bundle già costruito, che si apre con un doppio clic.

La dichiarazione sulle prove è corretta: `node test/model.test.js` riporta 9 prove superate e nessuna fallita.

Il riepilogo indica circa 15 KB per il bundle. Con il comando della tappa ho ottenuto 20.909 byte, 6.233 dopo gzip (Browserify 17.0.1, Node 26.15.1, `gzip -9`). Browserify conserva i commenti e non minifica, cioè non accorcia il testo del programma; passando il risultato a Terser 5.48.0 con `-c -m` si scende a 9.154 byte, 3.078 dopo gzip. Il metodo completo è in `corso/misure/tappe-3-4.md`. Di questo bundle conta anche che la sola unione aggiunge poco: i sorgenti concatenati pesano 20.146 byte.

Il README, alla riga 50, dice che watchify "ricompila ma ricarica la pagina intera". watchify riscrive il file e non sa nulla del browser: la pagina va ricaricata a mano, o con un altro strumento.

Il commento di `config.js` afferma che i moduli vengono incorporati "in ordine topologico". Nel bundle prodotto l'ordine è index, audio, config, model, ui; quello corretto di esecuzione emerge dalle chiamate. Lo stesso commento cita `test/config.test.js`, che non esiste.

Il commento di `ui.js` presenta `UI.init(mockAudio)` come possibile in una prova. Nessuna prova della tappa lo fa e, come si è visto, da sola quella sostituzione non basta.

Infine, le prove tutte verdi lasciano passare due difetti del modello. Se si accende un passo mentre la macchina è in muto e poi si toglie il muto, la modifica va persa: `toggleMute` ripristina la copia salvata prima. E `setBpm('abc')` porta il valore a `NaN`. L'interfaccia non può produrre il secondo caso, perché usa un cursore, ma può produrre il primo. Una prova dice che cosa accade nei casi che qualcuno ha pensato di scrivere.

## Esperimento guidato

Lavora su una copia fuori dal progetto.

```powershell title="esempio"
Copy-Item -Recurse step3_commonjs_browserify\step3_commonjs_browserify $env:TEMP\tappa3
Set-Location $env:TEMP\tappa3
npm ci
npm test
npm run build
(Get-Item dist\bundle.js).Length
```

1. Apri `dist/bundle.js` nell'editor. Trova la prima riga compressa, che è la `require` in miniatura, e la fine del file, con l'elenco degli ingressi. Poi cerca `},{"./config":3}]`: è la mappa del modello.

2. Aggiungi `console.log('eseguo config')` in `src/modules/config.js` e una riga analoga in `model.js`, `ui.js`, `audio.js` e `index.js`, ogni volta come ultima istruzione. Ricompila, apri `index.html` e confronta l'ordine dei messaggi con quello previsto sopra. `config` compare una volta sola, pur essendo richiesto da due moduli: è la cache.

3. In `model.js` sostituisci la riga `var Config = require('./config');` con `var nome = './config'; var Config = require(nome);`. `npm test` continua a passare, perché Node risolve durante l'esecuzione. `npm run build` termina senza errori, ma la pagina fallisce con `Cannot find module './config'`. Hai trovato la differenza fra risoluzione a runtime e a tempo di build. Ripristina.

4. Aggiungi in fondo a `test/model.test.js`, prima del riepilogo, la prova qui sotto ed eseguila. Fallisce, e documenta il difetto del muto.

```js title="esempio"
test('un passo acceso in muto resta acceso dopo', function() {
  Model.toggleMute();
  Model.toggleStep(3);
  Model.toggleMute();
  assert.strictEqual(Model.isStepActive(3), true);
});
```

5. Correggila cambiando il modello. La soluzione più semplice è non toccare `_steps`: il muto diventa un solo booleano e `_backup` scompare. L'interfaccia controlla già `isMuted()` prima di suonare. La prova esistente che si aspetta passi tutti spenti in muto ora fallisce: devi decidere quale comportamento è quello voluto. È una decisione sul prodotto, e la prova la rende visibile.

## Errori frequenti

Esportare assegnando a `exports`. Il chiamante riceve un oggetto vuoto e l'errore compare più tardi, quando una funzione risulta `undefined`.

Credere che la cache valga per nome. Vale per percorso risolto: due copie della stessa libreria sono due moduli con due stati.

Scambiare il bundle per una minificazione. Unire i file elimina le richieste; ridurre il testo è un passo distinto. Confrontare un bundle con commenti con uno minificato misura soprattutto i commenti.

Condividere stato fra le prove. Se una prova passa da sola e fallisce insieme alle altre, quasi sempre un modulo con cache ha conservato qualcosa.

Sostituire con un finto tutto ciò che si può. Se modello, audio e timer sono finti, la prova verifica la conversazione fra loro e non il comportamento. Conviene fingere solo ciò che esce dal programma: suono, tempo, rete.

## Laboratorio

In `laboratori/07-mini-bundler/` scrivi `impacchetta`, che riceve un oggetto con i sorgenti e restituisce una stringa JavaScript eseguibile. La funzione che trova i `require` è fornita e ignora commenti e stringhe: sui sorgenti veri della tappa è indispensabile, perché i commenti contengono esempi come `require('./modules/audio')` che, letti dal file sbagliato, porterebbero a percorsi inesistenti. L'ultima prova del bundler impacchetta proprio quei cinque file.

Il secondo esercizio estrae la logica di riproduzione in `creaSequencer`, con modello, audio e timer passati come parametri. La prova tiene l'elenco dei timer attivi e li fa scattare quando vuole.

```powershell title="esempio"
node --test laboratori/07-mini-bundler/prova.test.mjs
```

```powershell title="esempio"
$env:SOLUZIONE=1; node --test laboratori/07-mini-bundler/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Un indizio: se un sorgente finisce con un commento `//` e chiudi la funzione sulla stessa riga, la parentesi graffa entra nel commento. E `JSON.stringify` è il modo corretto di scrivere un percorso dentro codice generato.

## Domande di verifica

1. Perché la voce viene messa in cache prima di eseguire il modulo e non dopo?

<details><summary>Risposta</summary>

Con un ciclo, il secondo modulo richiede il primo mentre questo è ancora in esecuzione. Se la cache fosse vuota, il primo verrebbe eseguito di nuovo, richiederebbe ancora il secondo, e la ricorsione non finirebbe. Registrarlo prima permette di restituire le esportazioni parziali.

</details>

2. Perché ogni modulo del bundle ha una propria mappa delle richieste?

<details><summary>Risposta</summary>

Perché i percorsi sono relativi al file che li scrive. `'./config'` in `src/modules/model.js` e in un'altra cartella indica file diversi. La mappa conserva il risultato della risoluzione fatta durante la build.

</details>

3. Il bundle elimina la cascata di richieste del modulo 06. Che cosa peggiora in cambio?

<details><summary>Risposta</summary>

L'unità di aggiornamento della cache del browser. Una modifica a una riga cambia l'intero file, quindi l'utente scarica di nuovo tutto. Inoltre riceve anche il codice che non userà in quella visita. Da qui nascono le tecniche di divisione del bundle in più parti.

</details>

4. `UI.init(audioFinto)` rende provabile l'interfaccia in Node?

<details><summary>Risposta</summary>

No. Toglie la dipendenza da `AudioContext`, ma `ui.js` usa ancora `document`, `requestAnimationFrame` e `setInterval` come nomi globali, e importa il modello direttamente. Servirebbe un DOM simulato oppure la separazione della logica dal disegno.

</details>

5. Una prova verifica `Model.setBpm(140)` e passa. Che cosa non dice?

<details><summary>Risposta</summary>

Che cosa accade con valori fuori intervallo, con stringhe non numeriche o con numeri decimali, che `parseInt` tronca. Dice soltanto che un valore intero valido viene conservato.

</details>

## Limite e passo successivo

CommonJS è una convenzione costruita con funzioni e oggetti ordinari: `require` è una chiamata e `module.exports` un valore. È la sua forza, perché si implementa in dieci righe, ed è il suo limite. Uno strumento deve indovinare che cosa verrà richiesto e quali proprietà verranno usate, perché entrambe le cose possono dipendere da un calcolo.

Il [modulo 08](08-es-modules-webpack.md) introduce i moduli come sintassi del linguaggio. Nomi importati ed esportati diventano leggibili senza eseguire il programma, e su questa certezza poggiano il controllo degli errori, l'eliminazione del codice inutile e legami che restano aggiornati.

Negli stessi anni un'altra strada affrontava il disegno rifatto per intero, con modelli che avvisano le viste: è il ponte B, nel [modulo 24](24-backbone-mvc-eventi.md).

## Fonti

- [Node.js, CommonJS modules](https://nodejs.org/api/modules.html)
- [Node.js, Test runner](https://nodejs.org/api/test.html)
- [Node.js, vm](https://nodejs.org/api/vm.html)
- [Browserify](https://github.com/browserify/browserify)
- Misure: `corso/misure/tappe-3-4.md`
