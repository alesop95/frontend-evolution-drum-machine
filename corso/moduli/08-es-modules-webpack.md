---
titolo: Moduli ES, Babel e Webpack
parte: II Moduli
tappa: 4
durata: 150
prerequisiti: [5, 6, 7]
covers-paths:
  - step4_webpack_es6/step4_webpack_es6/webpack.config.js
  - step4_webpack_es6/step4_webpack_es6/package.json
  - step4_webpack_es6/step4_webpack_es6/index.html
  - step4_webpack_es6/step4_webpack_es6/src/index.js
  - step4_webpack_es6/step4_webpack_es6/src/modules/config.js
  - step4_webpack_es6/step4_webpack_es6/src/modules/model.js
  - step4_webpack_es6/step4_webpack_es6/src/modules/audio.js
  - step4_webpack_es6/step4_webpack_es6/src/modules/ui.js
  - step4_webpack_es6/step4_webpack_es6/test/model.test.js
---

# 8. Moduli ES, Babel e Webpack

Che cosa diventa possibile quando i moduli non sono più una convenzione costruita con funzioni, ma una parte della grammatica? La tappa 4 passa a `import` ed `export` e affida a Webpack e Babel la costruzione del file finale. Il modulo distingue ciò che garantisce il linguaggio, cioè struttura statica e legami vivi, da ciò che aggiungono gli strumenti: eliminazione del codice inutile, traduzione, sostituzione a caldo e mappe dei sorgenti.

## Che cosa saprai fare

- Descrivere le tre fasi con cui un modulo ES viene collegato ed eseguito.
- Prevedere quando un nome importato riflette un cambiamento e quando no.
- Spiegare perché un `export` inutilizzato sparisce e un metodo inutilizzato resta.
- Controllare che cosa Babel traduce davvero, a partire dai browser dichiarati.
- Configurare la sostituzione a caldo in modo che lo stato sopravviva, e capire quando non accade.

## Il problema

Nel modulo 07 `require` è una funzione. Il suo argomento può essere calcolato, la chiamata può stare in un `if`, il risultato è un oggetto le cui proprietà possono essere aggiunte in ogni momento. Uno strumento che volesse sapere quali parti di `config.js` servono dovrebbe, nel caso generale, eseguire il programma.

Mancano poi garanzie al programmatore. Un nome sbagliato, `Config.STEP_CONT`, vale `undefined` e l'errore emerge altrove. Un valore primitivo esportato è una copia che non si aggiorna. E lo stesso file non gira nel browser senza essere trasformato.

ES2015 affronta questi punti con una scelta sola: rendere importazioni ed esportazioni *dichiarazioni*, con posizione fissa e nomi scritti per esteso.

## Tre fasi: costruzione, collegamento, valutazione

Un programma a moduli ES viene avviato in tre fasi distinte.

Nella *costruzione* il motore analizza la sintassi del file d'ingresso, trova i suoi `import`, ottiene quei file e ripete, fino ad avere l'intero grafo. Non è stata eseguita ancora nessuna riga.

Nel *collegamento* controlla che ogni nome importato esista fra le esportazioni del modulo indicato, e associa ogni importazione alla variabile corrispondente. Se un nome manca, il programma non parte.

Nella *valutazione* esegue i moduli una volta ciascuno, prima le dipendenze e poi chi le usa: la stessa visita in profondità del modulo 06, a cui si aggiunge il supporto per `await` al primo livello.

La tappa 4 comincia così.

```js title="step4_webpack_es6/step4_webpack_es6/src/index.js"
import { init } from './modules/ui.js';

document.addEventListener('DOMContentLoaded', init);
```

In un ambiente che esegue i moduli direttamente, scrivere `import { inti }` non produce un `undefined` tardivo ma un `SyntaxError` prima dell'avvio, con il nome mancante nel messaggio. È una garanzia della specifica, e uno strumento può indebolirla: con la configurazione della tappa Webpack stampa un avviso, `export 'inti' (imported as 'inti') was not found`, ma produce comunque il bundle e termina con codice 0. Per fermare la build bisogna impostare `module.parser.javascript.exportsPresence` a `'error'`.

Dall'ordine delle fasi segue l'*hoisting* degli import: un'importazione scritta in fondo al file ha effetto prima della prima riga. Il modulo importato è già stato valutato quando il corpo comincia.

```js title="esempio"
console.log('corpo');
import './dep.js'; // dep.js stampa "dep"
// output: dep, poi corpo
```

La forma statica vieta di mettere `import` dentro un `if` e di calcolare il percorso. Quando serve davvero un caricamento condizionale esiste `import(percorso)`, che è un'altra cosa: un'espressione, valutata a runtime, che restituisce una promessa. Il fatto che sia una forma separata lascia intatta la certezza su tutte le altre.

I moduli introducono anche regole proprie: sono sempre in modo strict, le variabili al primo livello non diventano proprietà di `window`, e nel browser uno `<script type="module">` attende la fine dell'analisi del documento, salvo che abbia l'attributo `async`. Vengono richiesti con le regole CORS[^cors], e per questo i browser di norma non li caricano da una pagina aperta con `file://`.

[^cors]: Cross-Origin Resource Sharing, le regole con cui un server autorizza una pagina di un'altra origine a leggere le sue risposte.

I sorgenti della tappa usano percorsi relativi con l'estensione, quindi un browser recente li esegue senza Webpack. L'ho verificato sostituendo lo script con `<script type="module" src="src/index.js">` e servendo la cartella: i 16 passi compaiono, e i tempi di rete mostrano index, poi ui, poi model, audio e config insieme. È la stessa cascata del modulo 06. Il linguaggio risolve il problema dei moduli, non quello della latenza.

## I legami sono vivi

Importare un nome non copia un valore. Crea un collegamento in sola lettura alla variabile del modulo che la esporta.

```js title="esempio"
// contatore.js
export let n = 0;
export function incrementa() { n++; }
export default n;

// principale.js
import valore, { n, incrementa } from './contatore.js';
incrementa();
console.log(n);      // 1
console.log(valore); // 0
n = 9;               // TypeError
```

`n` vale 1 perché ogni lettura raggiunge la variabile originale. Assegnarla da fuori è vietato: solo il modulo che la possiede può modificarla, e questo conserva il principio dell'API pubblica visto nel modulo 05. In CommonJS `module.exports = { n }` avrebbe consegnato 0 per sempre, a meno di scrivere un getter.

`valore` resta 0 perché `export default n` esporta il risultato di un'espressione, valutata una volta. Se si vuole un default vivo si scrive `export { n as default }`. Nella tappa 4 la differenza non si nota: `export default new DrumModel()` esporta un oggetto, e a cambiare sono le sue proprietà.

Webpack deve imitare questo comportamento. Quando mantiene separati i moduli, registra per ogni esportazione una funzione che legge la variabile e la installa come getter su un oggetto, e riscrive ogni uso di `n` come lettura di una proprietà. È il secondo esercizio del laboratorio.

Nei cicli il legame vivo aiuta, ma non basta. Il nome è collegato fin dall'inizio; la variabile però può non essere ancora inizializzata. Se il modulo `a` importa `b`, e `b` durante la propria valutazione legge una `const` di `a`, ottiene `ReferenceError: Cannot access 'x' before initialization`. Se chiama una dichiarazione `function` di `a`, invece, funziona, perché le funzioni dichiarate vengono inizializzate già nel collegamento. L'errore è più onesto dell'`undefined` silenzioso di CommonJS.

## Tree shaking: che cosa cade e che cosa resta

Con nomi statici uno strumento può segnare le esportazioni raggiunte a partire dall'ingresso e scartare le altre. Il nome *tree shaking* descrive l'immagine dell'albero scosso; l'operazione è più vicina a quella di un raccoglitore di memoria, che parte dalle radici e conserva ciò che è raggiungibile.

Webpack lo ottiene con meccanismi distinti, e conviene non confonderli.

Il primo è l'analisi delle esportazioni usate. Quelle inutilizzate non vengono più esportate, e il minificatore elimina la variabile rimasta senza riferimenti. Avviene nella build di produzione: in sviluppo il codice resta.

Il secondo riguarda moduli interi. Un `import` chiede anche di eseguire il file, e un file può avere *effetti collaterali*: modificare un oggetto globale, registrare un foglio di stile. Se non si usa nessuna delle sue esportazioni, il modulo si può togliere solo sapendo che eseguirlo non serve. Webpack prova a dimostrarlo da sé; quando non riesce, lo conserva. `"sideEffects": false` in `package.json` è la dichiarazione di chi scrive il pacchetto: si può saltare un modulo di cui non si usa nulla. È una promessa e non viene verificata; se è falsa, un comportamento sparisce dalla sola versione di produzione.

Il terzo è la fusione dei moduli in un unico scope. Nella build della tappa Webpack segnala `./src/index.js + 4 modules`: non c'è più una tabella di funzioni con una `require`, e il minificatore vede tutto insieme.

Ho aggiunto delle stringhe sentinella ai sorgenti, su una copia, e le ho cercate nel bundle. Dove non è detto altro, la build è di produzione.

| Variante | Resta nel bundle? |
|---|---|
| Costante esportata da `config.js` e mai importata | no |
| La stessa costante, build di sviluppo | sì |
| Modulo importato, nessun nome usato, valore calcolato con `Object.fromEntries(...)` | sì |
| Lo stesso, con `"sideEffects": false` | no |
| Modulo CommonJS con `exports.nonUsato = ...` | no |
| Modulo CommonJS con `module.exports = { usato, nonUsato }` | sì |
| Metodo `reset()` di `DrumModel`, usato solo dalle prove | sì |

L'ultima riga è la più istruttiva per questa tappa. L'analisi lavora sulle esportazioni, e `model.js` ne ha una sola: l'istanza. I metodi sono proprietà raggiungibili attraverso un oggetto, e in generale non si può escludere che qualcuno le legga con un nome calcolato. Passare da un oggetto con molti metodi a funzioni esportate singolarmente non è quindi solo una questione di stile: cambia che cosa lo strumento può togliere.

## Babel, la build e i suoi pesi

Babel legge codice recente e produce codice equivalente per ambienti più vecchi. La configurazione della tappa gli affida ogni file `.js` fuori da `node_modules`.

```js title="step4_webpack_es6/step4_webpack_es6/webpack.config.js"
              ['@babel/preset-env', {
                /*
                 * targets definisce i browser da supportare.
                 * Babel compila solo le feature ES6+ non supportate
                 * da quei browser — nessuna trasformazione inutile.
                 */
                targets: '> 0.5%, last 2 versions, not dead'
              }]
```

La stringa è una richiesta a Browserslist, che la confronta con dati d'uso distribuiti in un pacchetto npm. Quando quel pacchetto viene aggiornato, il risultato può cambiare senza che cambi il file. `preset-env` traduce le costruzioni sintattiche mancanti in almeno un browser dell'elenco; con questa configurazione non aggiunge le funzioni di libreria mancanti, i *polyfill*.

Con i dati installati da `package-lock.json`, che fissa le versioni, i minimi che Babel ricava includono Chrome 109, Opera Mobile 80 e Safari 26.3. Sono tutti in grado di eseguire classi, funzioni freccia e `??`, quindi nel bundle quella sintassi rimane: Babel non ha quasi nulla da fare. Chiedendo esplicitamente Internet Explorer 11 e un runtime ES5 le funzioni freccia spariscono e il peso aumenta.

| Build | Byte | gzip |
|---|---:|---:|
| Produzione, configurazione della tappa | 8.554 | 2.738 |
| Sviluppo, senza server | 29.170 | 7.364 |
| Produzione per ES5 | 12.007 | 3.607 |
| Tappa 3, Browserify senza minificare | 20.909 | 6.233 |
| Tappa 3, minificata con Terser | 9.154 | 3.078 |

Misure con Webpack 5.107.2, Babel 7.29.7, Terser 5.48.0, Node 26.15.1 e `gzip -9`; comandi in `corso/misure/tappe-3-4.md`. Il confronto corretto fra le tappe è fra le due versioni minificate: la distanza è di 600 byte, non di dodicimila. Con cinque moduli tutti usati, il tree shaking non ha quasi nulla da eliminare.

Un dettaglio rende compatibili Babel e Webpack. `babel-loader` segnala a `preset-env` che il destinatario comprende i moduli ES, e `import` ed `export` non vengono tradotti. Se lo fossero, Webpack riceverebbe CommonJS e perderebbe la struttura statica su cui si basa l'analisi.

Il file minificato è illeggibile nel debugger. Una *source map* è un file JSON che associa posizioni del codice generato a posizioni nei sorgenti, e può riportarne il testo. La tappa non imposta `devtool`: in produzione non viene prodotta alcuna mappa. Con `--devtool source-map` ho ottenuto un file separato di 32.128 byte e un commento finale nel bundle che lo indica. Il browser lo scarica quando gli strumenti di sviluppo sono aperti, quindi non pesa sulla visita normale; pubblicarlo rende però leggibili i sorgenti.

## Sostituzione a caldo e stato

HMR[^hmr] sostituisce un modulo in un programma in esecuzione. Il server di sviluppo ricompila, avvisa il browser su una connessione aperta e il runtime scarica la nuova funzione del modulo. A quel punto resta la domanda decisiva: chi usa il modulo vecchio che cosa deve fare?

[^hmr]: Hot Module Replacement, sostituzione di moduli in un'applicazione in esecuzione.

Il runtime non può saperlo, quindi lo chiede al codice. L'aggiornamento risale il grafo dal modulo cambiato verso chi lo importa, finché trova qualcuno che abbia dichiarato `module.hot.accept` per quella dipendenza. Se arriva all'ingresso senza trovarlo, la pagina viene ricaricata. `hot: true` abilita il meccanismo e non fornisce nessuna di quelle dichiarazioni. Nei progetti React sono plugin dedicati a generarle per i componenti, e per questo sembra automatico.

Accettare `audio.js` dentro `ui.js` è un buon caso: l'audio non possiede dati dell'utente, e il modello resta dov'è.

```js title="esempio"
if (module.hot) {
  module.hot.accept('./audio.js', () => {
    console.log('audio sostituito, bpm conservato:', Model.bpm);
  });
}
```

Dopo l'aggiornamento il nome `Audio` dentro `ui.js` indica la nuova istanza, senza riassegnarlo: è di nuovo un legame vivo. L'istanza vecchia però lascia aperto il proprio `AudioContext`. Un modulo che possiede risorse dovrebbe rilasciarle in `module.hot.dispose`, chiudendo il contesto. Accettare `ui.js` sarebbe più difficile: rieseguire `init` aggiungerebbe altri sedici passi e altri ascoltatori, perché nella tappa manca un'operazione inversa.

## Singleton e campi privati

Un modulo ES viene valutato una volta per ogni realm[^realm] e per ogni indirizzo risolto. Chiunque importi `./model.js` riceve la stessa istanza di `DrumModel`; non perché la classe lo imponga, ma per la cache dei moduli. Un indirizzo diverso, anche solo per `?v=2`, produce un secondo modulo e un secondo stato: l'ho verificato con `import()` nel browser.

[^realm]: L'insieme di oggetti globali e intrinseci in cui il codice viene eseguito, per esempio una pagina o un iframe.

Un singleton è comodo finché ne serve uno. Due drum machine nella stessa pagina condividerebbero passi e tempo, e le prove hanno bisogno di `reset()`. Il rimedio non richiede React: basta esportare la classe e lasciare che sia la radice di composizione a creare l'istanza.

Nel passaggio alle classi la tappa ha perso qualcosa. Nelle tappe 1-3 lo stato era in variabili chiuse in una funzione; qui è in proprietà dell'oggetto.

```js title="step4_webpack_es6/step4_webpack_es6/src/modules/model.js"
class DrumModel {
  constructor() {
    this._steps       = Array(STEP_COUNT).fill(false);
    this._backup      = Array(STEP_COUNT).fill(false);
```

`Model._steps[0] = true` ora funziona da qualunque modulo e scavalca il getter `steps`, che continua a restituire una copia. Il segno `_` è rimasto uguale, ma prima accompagnava una protezione e adesso la sostituisce.

I campi privati, introdotti in ES2022, ristabiliscono il confine.

```js title="esempio"
class Modello {
  #passi = Array(16).fill(false);

  get passi() { return [...this.#passi]; }
  alterna(i) { this.#passi[i] = !this.#passi[i]; }
}
```

`#passi` non è una proprietà con un nome strano. Non compare in `Object.keys` né in `JSON.stringify`, `modello['#passi']` cerca una proprietà pubblica inesistente, e scrivere `modello.#passi` fuori dalla classe è un errore di sintassi. Il controllo riguarda la classe: un metodo può leggere il campo privato di un'altra istanza della stessa classe. Restano valide le cautele del modulo 05, perché un getter che restituisse l'array interno lo esporrebbe comunque.

C'è un effetto da conoscere: un `Proxy` attorno all'istanza non possiede i campi privati, e chiamare attraverso di esso un metodo che li legge lancia `TypeError`. Conta quando una libreria avvolge gli oggetti per osservarli.

## Che cosa correggere nella tappa originale

Il README, alla riga 5, dichiara `dist/bundle.js` già compilato, ma la cartella manca, come nella tappa 3. Serve `npm run build`. Il riepilogo indica circa 8 KB per il bundle, e la misura lo conferma: 8.554 byte. Anche le 7 prove dichiarate passano.

Il difetto più serio riguarda `npm run dev`. `index.html` chiede `dist/bundle.js`, mentre il server di sviluppo conserva il bundle in memoria e lo pubblica come `/bundle.js`. Con una copia appena installata la pagina riceve 404 e non mostra alcun passo. Dopo un `npm run build` va peggio: il server trova sul disco il vecchio file di produzione e serve quello, quindi le modifiche ai sorgenti non hanno effetto visibile. Occorre far coincidere i due indirizzi con `devMiddleware.publicPath`.

Corretto l'indirizzo, l'HMR promesso "senza ricaricare la pagina" non avviene. Ho scritto una proprietà su `window`, acceso un passo e modificato `ui.js`: la pagina si è ricaricata e ha perso entrambi. Le ragioni sono due. Nessun modulo chiama `module.hot.accept`. E `static: './'` fa osservare al server l'intera cartella, sorgenti compresi, come file statici: ogni modifica provoca una ricarica per conto suo. In `corso/tappe-riparate/step4_webpack_es6/` c'è una copia con le due correzioni dell'esperimento già applicate.

Il commento di `webpack.config.js` e il pannello nella pagina dicono che Babel compila verso ES5. Con i browser dichiarati non accade. Le prove usano poi una configurazione diversa, `['@babel/preset-env']` senza `targets`, che traduce invece verso ES5: verificano un codice trasformato in modo differente da quello pubblicato.

Il commento della prova sostiene che gli `import` richiedano `--experimental-vm-modules` e siano stabili da Node 20. Quell'opzione riguarda l'API `vm`. Secondo la documentazione di Node i moduli ES sono stabili dalle versioni 12.22, 14.17 e 15.3. Con Node 26 `require('./src/modules/model.js')` funziona direttamente, senza Babel, con un avviso perché `package.json` non dichiara `"type": "module"`. Il file `test/model.test.mjs` citato non esiste.

Il commento di `config.js` annuncia `export default`, ma il file contiene solo esportazioni con nome; l'esempio nel pannello della pagina, `import Config from './modules/config.js'`, non troverebbe un default. Il commento di `model.js` rimanda alla tappa successiva per la vera privacy dei campi: i sorgenti della tappa 5 non contengono campi `#`, che nel progetto compaiono nella tappa 9.

L'appendice definisce il tree shaking "impossibile con CommonJS". La tabella mostra che Webpack 5 riconosce almeno i casi semplici. La differenza reale è fra una garanzia del linguaggio e un'analisi che funziona quando il codice ha una forma riconoscibile.

Infine `ui.js` spiega che l'iniezione della tappa 3 non serve più, perché Jest, uno strumento di prova, può sostituire i moduli. È una scelta con un costo: la prova dipende dal percorso del file e dallo strumento, mentre un parametro funziona ovunque.

## Esperimento guidato

```powershell title="esempio"
Copy-Item -Recurse step4_webpack_es6\step4_webpack_es6 $env:TEMP\tappa4
Set-Location $env:TEMP\tappa4
npm ci
npx webpack serve --mode development
```

1. Apri `http://localhost:8080/`. La pagina mostra la cornice senza passi, e in console `dist/bundle.js` risulta mancante. Apri `http://localhost:8080/bundle.js`: il bundle c'è, a un altro indirizzo.

2. Ferma il server con Ctrl+C e sostituisci il blocco `devServer` di `webpack.config.js`.

```js title="esempio"
  devServer: {
    static: { directory: './', watch: false },
    devMiddleware: { publicPath: '/dist/' },
    port: 8080,
    hot: true
  }
```

3. Riavvia: compaiono i 16 passi. Accendi il passo 2, esegui `window.segno = 1` in console e cambia una stringa in `src/modules/ui.js`. La pagina si ricarica: `window.segno` è sparito e il passo è spento. Il cambiamento è risalito fino all'ingresso senza che nessuno lo accettasse.

4. Aggiungi in fondo a `ui.js` il blocco `module.hot.accept` mostrato sopra. Ricarica, accendi di nuovo il passo 2, riscrivi `window.segno = 1`, poi in `audio.js` cambia la frequenza iniziale della cassa da 150 a 300. La console riporta l'aggiornamento di `audio.js`, il segno e il passo sono ancora lì, e il prossimo colpo di cassa usa la frequenza nuova.

5. Aggiungi a `config.js` la riga `export const SENTINELLA = 'foglia-secca';` ed esegui `npm run build`. Cerca il testo con `Select-String -Path dist\bundle.js -Pattern 'foglia-secca'`: nessun risultato. Ripeti con `npx webpack --mode development` e lo ritrovi.

6. Cerca `reset` nel bundle di produzione: c'è, benché nessun modulo dell'applicazione lo chiami. Spiega perché l'esportazione inutile è caduta e il metodo inutile no.

7. In `model.js` rinomina ogni `this._steps` in `this.#steps`, dichiara `#steps;` come prima riga della classe ed esegui `npm test`. Le 7 prove passano, perché usavano solo l'API pubblica.

## Errori frequenti

Attribuire al linguaggio ciò che fa lo strumento. `import` garantisce struttura e legami; il bundle, la minificazione e l'HMR sono scelte di Webpack.

Trattare gli avvisi di build come rumore. Un'importazione inesistente, nella configurazione della tappa, è soltanto un avviso: una pipeline che guarda il codice d'uscita pubblicherebbe un bundle che non avvia nulla.

Confrontare i pesi di una build di sviluppo e di una di produzione, o di file minificati e non. La differenza misura la configurazione.

Dichiarare `"sideEffects": false` in un progetto che importa fogli di stile o file che registrano qualcosa. In quel caso si elencano i file da conservare: `"sideEffects": ["*.css"]`.

Importare un foglio di stile e aspettarsi che funzioni ovunque. `import './a.css'` non è JavaScript: con la configurazione predefinita Webpack 5 si ferma con `You may need an appropriate loader`, finché non dichiari `css-loader`, che lo legge, e `style-loader`, che lo inserisce nella pagina. Vite, usato dalla tappa 5, lo accetta senza configurazione. È una scelta dello strumento e non del linguaggio.

Destrutturare un namespace e aspettarsi aggiornamenti. `const { n } = await import('./contatore.js')` copia il valore in una costante nuova; il legame vivo è nella proprietà del namespace, non nella copia.

Dedurre che un modulo sia un singleton in assoluto. Lo è per indirizzo risolto e per ambiente: due copie nel bundle, un iframe o un worker hanno ciascuno la propria istanza.

Pensare che Babel renda disponibile ogni novità. Traduce la sintassi; una funzione di libreria assente nel browser resta assente senza un polyfill.

## Laboratorio

In `laboratori/08-tree-shaking/` il primo esercizio è `analizza`, che riceve un grafo già descritto e calcola moduli inclusi, nomi vivi e nomi rimossi. Le prove contengono il grafo della tappa 4 con una costante in più, un modulo con e senza effetti, un file che riesporta e un ciclo. Il secondo è `creaRegistro`, un runtime in miniatura con legami vivi ottenuti da getter.

```powershell title="esempio"
node --test laboratori/08-tree-shaking/prova.test.mjs
```

```powershell title="esempio"
$env:SOLUZIONE=1; node --test laboratori/08-tree-shaking/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Un esempio svolto prima di cominciare. L'ingresso importa `barile.js` e ne usa `a`; `barile.js` riesporta `a` da `a.js` e `b` da `b.js`; tutti tranne l'ingresso dichiarano `effetti: false`. Si include l'ingresso, che rende vivo `a` di `barile.js`. Usarlo include `barile.js` e rende vivo `a` di `a.js`, che viene incluso. Nessuno ha raggiunto `b`: `b.js` è importato da un modulo incluso, ma non ha effetti e non serve, quindi resta fuori.

Il modello del laboratorio ragiona per esportazioni e tratta `effetti` come un dato. Webpack in più analizza le istruzioni di ogni modulo per dimostrare da solo l'assenza di effetti.

## Domande di verifica

1. Perché un nome importato inesistente può essere scoperto prima di eseguire il programma?

<details><summary>Risposta</summary>

Perché esportazioni e importazioni sono dichiarazioni leggibili dalla sola sintassi. Nella fase di collegamento il motore conosce entrambi gli elenchi e può confrontarli. In CommonJS le proprietà di `module.exports` esistono solo dopo l'esecuzione.

</details>

2. `export let bpm = 120` e una funzione `imposta` nello stesso modulo. Un altro modulo importa `bpm` e chiama `imposta(90)`. Che cosa legge poi, e può assegnare `bpm` direttamente?

<details><summary>Risposta</summary>

Legge 90, perché il nome è un collegamento alla variabile. Non può assegnarla: un'importazione è in sola lettura e il tentativo lancia `TypeError`.

</details>

3. Il bundle contiene `reset()`, che nessuno chiama. Come cambieresti `model.js` perché possa cadere?

<details><summary>Risposta</summary>

Esportando funzioni separate invece di un'istanza con metodi, per esempio `export function toggleStep(i)` e `export function reset()`. A quel punto `reset` è un'esportazione, e se nessun modulo raggiunto dall'ingresso la importa viene eliminata.

</details>

4. `hot: true` è impostato e una modifica ricarica comunque la pagina. Quali cause controlli?

<details><summary>Risposta</summary>

Se qualche modulo lungo il percorso accetta l'aggiornamento con `module.hot.accept`; se il server osserva i sorgenti anche come file statici, il che provoca una ricarica indipendente; e se la pagina sta usando davvero il bundle servito dalla memoria.

</details>

5. Perché le prove della tappa non sono influenzate dalla scelta fra `_steps` e `#steps`?

<details><summary>Risposta</summary>

Perché verificano il comportamento attraverso getter e metodi pubblici. Una prova che leggesse `Model._steps` si romperebbe, e segnalerebbe un cambiamento interno che non riguarda chi usa il modello.

</details>

6. Un modulo è importato soltanto per registrare un gestore di errori globale. Che cosa accade con `"sideEffects": false`?

<details><summary>Risposta</summary>

Webpack può eliminarlo dalla build di produzione, perché nessuna sua esportazione è usata e il pacchetto ha promesso che saltarlo è lecito. In sviluppo potrebbe funzionare e in produzione no. Il file va elencato fra quelli con effetti.

</details>

## Limite e passo successivo

La seconda parte del corso si chiude qui. In quattro tappe le dipendenze sono passate da una lista scritta a mano a una struttura che il linguaggio stesso verifica, e gli strumenti l'hanno usata per unire, ridurre e aggiornare il codice.

Un'altra parte del programma è rimasta quasi ferma. `_render` ha la stessa struttura della tappa 1: a ogni passo percorre tutti gli elementi e ricalcola le classi, e ogni punto che modifica il modello deve ricordarsi di chiamarla. Nessun sistema di moduli può occuparsene. Il [modulo 09](09-react-render-riconciliazione.md) affronta proprio questo: descrivere l'interfaccia come funzione dello stato e lasciare a una libreria il compito di aggiornare il documento.

Prima degli hook, React si scriveva con le classi e spesso con Redux. Il ponte C, nel [modulo 25](25-react-classi-redux.md), racconta quel passaggio; conviene leggerlo dopo i moduli 09, 10 e 14.

## Fonti

- [MDN, JavaScript modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
- [MDN, Private elements](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements)
- [ECMAScript, specifica del linguaggio: Modules](https://tc39.es/ecma262/)
- [Node.js, ECMAScript modules](https://nodejs.org/api/esm.html)
- [Webpack, Tree Shaking](https://webpack.js.org/guides/tree-shaking/)
- [Webpack, Hot Module Replacement](https://webpack.js.org/concepts/hot-module-replacement/) e [API](https://webpack.js.org/api/hot-module-replacement/)
- [Webpack, DevServer](https://webpack.js.org/configuration/dev-server/) e [Devtool](https://webpack.js.org/configuration/devtool/)
- [Babel, preset-env](https://babeljs.io/docs/babel-preset-env)
- Misure: `corso/misure/tappe-3-4.md`
