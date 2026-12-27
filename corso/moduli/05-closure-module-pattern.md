---
titolo: Closure e module pattern
parte: II Moduli
tappa: 1
durata: 110
prerequisiti: [1, 2, 3]
covers-paths:
  - step1_module_pattern/step1_module_pattern/index.html
  - step1_module_pattern/step1_module_pattern/script.js
  - step1_module_pattern/step1_module_pattern/README.md
---

# 5. Closure e module pattern

Come si può nascondere lo stato di un programma in un linguaggio che, fino a ES2015, non aveva moduli e aveva come unico confine lo scope di una funzione? Questo modulo parte dalla regola con cui JavaScript risolve i nomi, ne ricava le closure, e con le closure costruisce i quattro moduli della tappa 1. Poi misura il confine ottenuto: che cosa protegge davvero, che cosa lascia passare e quale problema non affronta.

## Che cosa saprai fare

- Seguire a mano la risoluzione di un nome lungo la catena degli ambienti lessicali.
- Spiegare perché una closure cattura variabili e non valori.
- Leggere una IIFE con parametri e dire in quale istante ogni dipendenza viene letta.
- Distinguere il binding privato dall'oggetto a cui punta, e decidere quando serve una copia difensiva.
- Prevedere come fallisce un programma se i suoi script vengono caricati nell'ordine sbagliato.

## Il problema

La tappa 0 tiene lo stato in variabili dichiarate con `var` al livello più esterno di uno script classico. In quella posizione `var` fa due cose: crea una variabile visibile a tutti gli script della pagina e aggiunge una proprietà omonima all'oggetto globale `window`. Due script che scelgono lo stesso nome condividono la stessa variabile senza che nessuno dei due lo sappia.

Il guasto tipico è silenzioso. Una libreria inclusa dopo la drum machine dichiara `var mute = 'no'`: la dichiarazione ripetuta con `var` è lecita, l'assegnazione sovrascrive il valore, e la stringa `'no'` è vera in un contesto booleano. La macchina tace e la console non mostra nulla. L'errore si manifesta lontano da chi lo ha causato.

Servono quindi due cose distinte. La prima è uno spazio in cui i nomi non si scontrino. La seconda è un confine: il resto del programma deve poter usare il modello, ma soltanto attraverso le operazioni che il modello prevede. Uno spazio di nomi condiviso, come un oggetto `DrumMachine` con dentro tutte le variabili, risolverebbe solo la prima.

## Lo scope è una catena di ambienti

Quando il motore esegue una funzione crea un *ambiente lessicale*: una struttura che associa i nomi dichiarati lì dentro ai loro valori. Ogni ambiente ha un riferimento a quello che lo contiene. Per risolvere un nome il motore guarda nell'ambiente corrente, poi in quello esterno, e così via fino all'ambiente globale; se non trova nulla, la lettura lancia `ReferenceError`.

Il punto decisivo è come si stabilisce qual è l'ambiente esterno. Non è quello di chi chiama la funzione, ma quello in cui la funzione è stata creata. La specifica del linguaggio registra questo legame in un campo interno dell'oggetto funzione, chiamato `[[Environment]]`, nel momento in cui la definizione viene valutata. Si parla di scope *lessicale* perché basta il testo del programma per sapere dove verrà cercato un nome.

```js title="esempio"
var bpm = 120;

function leggi() { return bpm; }

function prova() {
  var bpm = 60;
  return leggi();
}

prova(); // 120
```

La chiamata avviene dentro `prova`, dove `bpm` vale 60. Ma `leggi` è stata creata al livello esterno, quindi il suo ambiente esterno è quello globale e il risultato è 120. Seguiamo i passi: `leggi` viene invocata, nasce un ambiente vuoto, `bpm` non c'è, si passa all'ambiente registrato in `[[Environment]]`, che è il globale, e lì `bpm` vale 120. L'ambiente di `prova` non viene mai consultato.

`var` ha come confine la funzione, mentre `let` e `const` hanno come confine il blocco. La tappa 1 usa soltanto `var`, e per questo ogni volta che le serve uno spazio nuovo deve creare una funzione.

## La closure cattura variabili

Una *closure* è una funzione insieme all'ambiente in cui è stata creata. In JavaScript lo sono tutte le funzioni; il termine diventa interessante quando la funzione sopravvive alla chiamata che ha creato l'ambiente. Finché la funzione è raggiungibile, lo è anche quel suo ambiente, e le variabili che usa restano in vita.

```js title="esempio"
function creaOrologio() {
  var indice = 0;
  return {
    avanza: function () { indice = (indice + 1) % 16; },
    leggi: function () { return indice; }
  };
}

var a = creaOrologio();
var b = creaOrologio();
a.avanza();
a.avanza();
a.leggi(); // 2
b.leggi(); // 0
```

Ogni chiamata a `creaOrologio` crea un ambiente nuovo con il proprio `indice`. I due metodi di `a` condividono lo stesso ambiente: `avanza` scrive e `leggi` vede la scrittura, perché entrambi si riferiscono alla variabile e non a una fotografia del suo valore. `b` ha un ambiente diverso, quindi non risente di nulla.

Che si catturi la variabile e non il valore spiega anche un errore famoso. Il ciclo seguente registra tre funzioni che chiudono sulla stessa `i`, perché `var` crea una sola variabile per l'intera funzione.

```js title="esempio"
var gestori = [];
for (var i = 0; i < 3; i++) {
  gestori.push(function () { return i; });
}
gestori.map(function (g) { return g(); }); // [3, 3, 3]
```

Quando i gestori vengono chiamati il ciclo è finito e l'unica `i` vale 3. La tappa 1 evita il guasto passando l'indice a una funzione invocata a ogni giro: il parametro è una variabile nuova per ogni chiamata.

```js title="step1_module_pattern/step1_module_pattern/script.js"
  function _buildTunes() {
    var container = document.getElementById('tunes');
    for (var i = 0; i < Config.STEP_COUNT; i++) {
      (function(idx) {
        var tune = document.createElement('div');
```

Con `let` il problema scompare senza la funzione aggiuntiva: la specifica prevede che un ciclo `for` con `let` crei un ambiente nuovo a ogni iterazione, copiandovi il valore corrente.

## La IIFE e la sua API pubblica

Se una funzione crea uno spazio di nomi, basta invocarla subito e una volta sola per ottenere un modulo. È la *IIFE*[^iife]. Le parentesi attorno alla funzione, o qualunque posizione in cui il parser si aspetta un'espressione, servono perché una riga che comincia con `function` verrebbe letta come dichiarazione, e una dichiarazione non si può invocare sul posto.

[^iife]: Immediately Invoked Function Expression, espressione di funzione invocata immediatamente.

Il modello della tappa 1 comincia così.

```js title="step1_module_pattern/step1_module_pattern/script.js"
DrumMachine.Model = (function(Config) {

  /* ── Stato privato (non accessibile dall'esterno) ── */
  var _steps          = Array(Config.STEP_COUNT).fill(false);
  var _stepsBackup    = Array(Config.STEP_COUNT).fill(false);
  var _activeIndex    = 0;
  // ...
  return {

    /* Lettura stato */
    getSteps: function()       { return _steps.slice(); },
    getActiveIndex: function() { return _activeIndex; },
  // ...
}(DrumMachine.Config));
```

Leggiamolo nell'ordine in cui il motore lo esegue. Prima viene valutato l'argomento `DrumMachine.Config`, che deve quindi esistere già. Poi la funzione viene invocata: nasce un ambiente con il parametro `Config` e le variabili `_steps`, `_activeIndex` e le altre. Il corpo termina restituendo un oggetto con dei metodi, ciascuno dei quali è una closure su quell'ambiente. Infine l'oggetto viene assegnato a `DrumMachine.Model`. Da questo momento nessun nome accessibile dall'esterno conduce a `_steps`, ma i metodi continuano a usarla.

L'oggetto restituito è l'*API*[^api] del modulo. La funzione viene eseguita una volta, quindi esiste un solo modello per pagina: chi volesse due drum machine dovrebbe trasformare la IIFE in una funzione con un nome e chiamarla due volte, come `creaOrologio`. La differenza fra un modulo e una fabbrica sta tutta qui, nel numero di invocazioni.

[^api]: Application Programming Interface, l'insieme delle operazioni che un componente offre agli altri.

Il segno `_` davanti ai nomi non ha alcun effetto. In questa tappa la privacy viene dalla closure e il segno è un promemoria per chi legge. Nella tappa 4 lo stesso segno comparirà su proprietà di oggetti, dove non protegge niente: il modulo 08 torna sulla differenza.

La riga `var DrumMachine = DrumMachine || {};` permette a più file di contribuire allo stesso *namespace*. La dichiarazione viene issata in cima allo script; se la variabile globale esiste già, `var` non la azzera e l'espressione restituisce l'oggetto esistente, altrimenti ne crea uno nuovo.

## Che cosa protegge e che cosa no

La closure protegge il binding, cioè il legame fra il nome `_steps` e il suo valore. Non protegge l'oggetto a cui il nome punta, se un riferimento a quell'oggetto esce dal modulo. Per questo `getSteps` restituisce `_steps.slice()`: chi riceve l'array può modificarlo, ma modifica una copia. Restituire `_steps` avrebbe consegnato la chiave dello stato, pur con tutte le variabili private al loro posto.

`slice` copia un solo livello. Basta per un array di booleani, non per una matrice: `griglia.slice()` crea un nuovo array esterno che contiene le stesse righe. La *copia difensiva* deve arrivare fino alla profondità modificabile, e vale anche in ingresso: se un metodo conserva un array ricevuto come argomento, chi lo ha passato possiede ancora un riferimento allo stato interno. È il primo esercizio del laboratorio.

`DrumMachine.Config` mostra il caso opposto. Il commento nel file parla di un oggetto "frozen", ma nel codice non c'è alcuna chiamata a `Object.freeze`: dalla console, `Object.isFrozen(DrumMachine.Config)` risponde `false`. Qualunque script può eseguire `DrumMachine.Config.STEP_COUNT = 8` e cambiare il comportamento del modello, che rilegge quel valore a ogni avanzamento dell'orologio. E `Object.freeze` da solo non basterebbe: congela le proprietà dirette, mentre `INSTRUMENT_NAMES` resterebbe un array modificabile.

Anche l'API pubblica è un oggetto ordinario. Si può sostituire un suo metodo, `DrumMachine.Model.getSteps = ...`, e tutti i chiamanti useranno la versione nuova. Congelare l'oggetto restituito impedisce questa sostituzione.

Resta da dire che cosa questo confine non è. Non è una misura di sicurezza: uno script ostile caricato nella stessa pagina può sostituire `Array.prototype.slice`, che `getSteps` cerca a ogni chiamata, e ricevere così l'array privato, oppure leggere il DOM. Il module pattern difende da errori e accoppiamenti involontari fra parti dello stesso programma, non da un avversario.

## Le dipendenze dipendono dall'ordine

La IIFE dell'interfaccia riceve i tre moduli che usa.

```js title="step1_module_pattern/step1_module_pattern/script.js"
DrumMachine.UI = (function(Config, Model, Audio) {
// ...
}(DrumMachine.Config, DrumMachine.Model, DrumMachine.Audio));
```

La riga finale è più informativa di quanto sembri: elenca le dipendenze. Ma è un'espressione, valutata nell'istante in cui lo script raggiunge quel punto. Se `DrumMachine.Model` non esiste ancora, leggere una proprietà assente da un oggetto non è un errore: vale `undefined`, e `undefined` diventa per sempre il valore del parametro `Model`.

Supponiamo di dividere `script.js` in quattro file, ripetendo in testa a ciascuno la riga `var DrumMachine = DrumMachine || {};`, e di sbagliarne l'ordine. Senza quella riga, che oggi compare una volta sola, ogni file caricato prima di Config si fermerebbe con `DrumMachine is not defined`. Ho eseguito le permutazioni in Node, con un oggetto `document` finto, e i due errori possibili hanno sintomi molto diversi.

| Ordine | Al caricamento | Alla chiamata di `UI.init()` |
|---|---|---|
| Config, Audio, Model, UI | nessun errore | funziona: Model e Audio non dipendono l'uno dall'altro |
| Model prima di Config | `TypeError: Cannot read properties of undefined (reading 'STEP_COUNT')` | non ci si arriva |
| UI prima di Model | nessun errore | `Model` vale `undefined`: fallirà al primo uso |

Il modello legge `Config.STEP_COUNT` mentre viene costruito, quindi fallisce subito e vicino alla causa. L'interfaccia usa `Model` solo dentro le funzioni, quindi il caricamento riesce e l'errore arriva più tardi, con un messaggio che parla di una proprietà di `undefined` e non di un file caricato fuori posto. Caricare `model.js` dopo non rimedia: il parametro è già stato fissato.

La prima riga della tabella contiene un'altra lezione. Fra Model e Audio non c'è alcun vincolo, ma chi legge una sequenza di tag `<script>` non può saperlo: l'ordine totale nasconde quali relazioni siano necessarie e quali casuali. L'informazione vera è un grafo, e il modulo 06 partirà da lì.

La stessa valutazione anticipata decide come si sostituisce un modulo in una prova. Assegnare `DrumMachine.Audio = finto` dopo il caricamento non ha effetto sull'interfaccia, che conserva il riferimento all'oggetto originale; modificare un metodo di quell'oggetto, `DrumMachine.Audio.trigger = finto`, invece funziona. L'ho verificato nel browser con un clic su un passo: viene chiamato il metodo modificato, non l'oggetto nuovo.

## Che cosa correggere nella tappa originale

La tappa 1, così com'è distribuita, non funziona: aprendo `index.html` si ottiene una pagina vuota, senza errori in console. Il file termina a metà di un commento.

```html title="step1_module_pattern/step1_module_pattern/index.html"
║  Limiti che il passaggio successivo risolve:                                ║
║  ─ Dipendenze tra moduli gestite a mano: l'ordine dei <script src="script.js"></script>
</body>
</html>
```

Il commento aperto con `<!--` alla riga 8 non viene mai chiuso. Il parser HTML considera commento tutto ciò che segue fino alla fine del file, compresi lo script e il corpo della pagina: `document.scripts.length` vale 0. Il resto della pagina originale, con il marcatore di chiusura, il CSS e il corpo, si trova in cima a `script.js`, che infatti comincia con le parole "è critico" e le cornici del commento. Il file non è JavaScript valido, e `node --check` lo conferma con un `SyntaxError` alla prima riga.

La causa probabile, ricostruita dal contenuto e quindi da prendere come lettura dell'autore, è un'estrazione automatica dello script che ha cercato il primo `<script>` del file e lo ha trovato dentro il commento, nella frase "l'ordine dei `<script>` è critico". Il codice dell'applicazione è comunque completo, dalla riga 424 di `script.js`, e l'esperimento mostra come ricomporre la pagina.

Tre affermazioni vanno precisate. Il README parla di quattro moduli e nota correttamente che stanno in un solo file, ma aggiunge che `index.html` carica `style.css`: non c'è alcun collegamento a quel foglio, perché lo stile era incorporato nella pagina. Il commento alle righe 748-751 dice che l'interfaccia raggiunge il modello con `DrumMachine.Model.toggleStep(i)`: il codice usa il parametro `Model`, e il namespace viene letto una volta sola, alla riga 1008. L'appendice del documento sostiene che la dipendenza "non è dichiarata in alcun modo nel codice" e che l'errore è silenzioso: la riga 1008 la dichiara, sebbene in una forma che nessuno strumento controlla, e l'errore può essere immediato o ritardato secondo il momento in cui la dipendenza viene letta.

Il commento alle righe 581-583 presenta come vantaggio la possibilità di sostituire `DrumMachine.Audio` con uno stub. Come si è visto, vale solo se la sostituzione avviene prima che la IIFE dell'interfaccia venga eseguita.

## Esperimento guidato

Lavora su una copia: le tappe originali non si modificano. Da PowerShell, nella cartella del progetto:

```powershell title="esempio"
Copy-Item -Recurse step1_module_pattern\step1_module_pattern $env:TEMP\tappa1
Set-Location $env:TEMP\tappa1
```

1. Apri `index.html` nel browser e controlla nella console `document.scripts.length`. Vale 0: il parser ha inghiottito lo script nel commento, quindi non c'è nessun errore da mostrare. Una pagina vuota con la console pulita è un indizio sul documento, non sul codice.

2. Crea il file `ripara.mjs` qui sotto ed eseguilo con `node ripara.mjs`. Reinserisce il contenuto di `script.js` nel punto da cui era stato tolto. La funzione come secondo argomento di `replace` evita che eventuali sequenze come `$&` nel codice vengano interpretate.

```js title="esempio"
import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync('index.html', 'utf8');
const js = readFileSync('script.js', 'utf8');
const intera = html.replace('<script src="script.js"></script>', () => `<script>${js}</script>`);
writeFileSync('riparato.html', intera);
```

3. Apri `riparato.html`: compaiono i 16 passi. Se hai già provato a ricomporre la pagina e vuoi un confronto, in `corso/tappe-riparate/step1_module_pattern/` c'è una copia funzionante con HTML, CSS e script in file separati. Nella console esegui `Object.keys(DrumMachine)` e poi `DrumMachine.Model._steps`. La seconda vale `undefined`, perché `_steps` non è una proprietà di nessun oggetto.

4. Esegui `const s = DrumMachine.Model.getSteps(); s[1] = true; DrumMachine.Model.isStepActive(1)`. Il risultato è `false`: hai modificato la copia.

5. Ora guarda dentro la closure con gli strumenti di sviluppo. Metti un punto di interruzione nella funzione `toggleStep`, clicca un passo e apri il riquadro degli ambiti: sotto la voce della closure trovi `_steps`, `_mute` e le altre. Il programma non può raggiungerle, il debugger sì.

6. Esegui `DrumMachine.Audio = { trigger: () => console.log('finto') }` e clicca un passo: senti ancora il suono originale. L'interfaccia possiede il riferimento ricevuto al caricamento.

7. Ricarica ed esegui `DrumMachine.Config.STEP_COUNT = 8`, poi premi Play. L'orologio torna a zero dopo otto passi, mentre sullo schermo ne restano sedici. Un oggetto di configurazione modificabile ha appena creato uno stato incoerente senza toccare una sola variabile privata.

## Errori frequenti

Credere che una closure copi i valori. Se due funzioni nate nello stesso ambiente vedono dati diversi, o la stessa quando te ne aspetti due, chiediti quante volte è stata eseguita la funzione esterna: il numero di ambienti è quello.

Restituire l'array interno perché "tanto lo legge soltanto". Il primo chiamante che esegue `sort()` o `push()` riordina lo stato del modulo, e l'errore appare altrove. O si copia, o si restituisce qualcosa che non si può modificare.

Esporre un valore primitivo invece di un lettore. `return { bpm: _bpm }` copia il numero al momento del `return`; le modifiche successive di `_bpm` non si vedranno. Per questo l'API della tappa 1 ha `getBpm()`. Il modulo 08 mostrerà che i moduli ES si comportano diversamente.

Pensare che il namespace dichiari le dipendenze. Scrivere `DrumMachine.Model` dentro una funzione rimanda la lettura al momento dell'uso, quindi nasconde l'errore di ordine ancora più a lungo.

Dimenticare il punto e virgola prima di una IIFE. Se la riga precedente termina senza `;` e la successiva comincia con `(`, il parser legge una chiamata di funzione. Il problema si presenta soprattutto concatenando file.

## Laboratorio

La cartella è `laboratori/05-stato-privato/`. Nel primo esercizio scrivi una fabbrica di modelli con più canali: la griglia è una matrice, quindi la copia di un livello non basta, e il confine va difeso in entrambe le direzioni. I metodi non usano `this`, così funzionano anche staccati dall'oggetto. Nel secondo scrivi `installa`, che aggiunge un modulo a un namespace verificando le dipendenze: trasforma l'errore tardivo visto sopra in un errore immediato che nomina chi manca.

Da `corso/`:

```powershell title="esempio"
node --test laboratori/05-stato-privato/prova.test.mjs
```

Per eseguire la soluzione di riferimento:

```powershell title="esempio"
$env:SOLUZIONE=1; node --test laboratori/05-stato-privato/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Un indizio per la validazione del tempo: `Number('')` vale 0 e `parseInt('12abc', 10)` vale 12. Nessuna delle due conversioni basta da sola. La tappa originale usa `parseInt` senza controlli, e `setBpm('abc')` porta il modello a `NaN`.

## Domande di verifica

1. In quale momento viene stabilito l'ambiente esterno di una funzione, e che cosa cambierebbe se dipendesse dal chiamante?

<details><summary>Risposta</summary>

Alla creazione della funzione, quando la sua definizione viene valutata. Se dipendesse dal chiamante, il significato dei nomi liberi cambierebbe a ogni chiamata e i metodi del modello non troverebbero più `_steps`, perché chi li chiama non ha quella variabile nel proprio scope.

</details>

2. `getSteps` restituisce una copia. Perché `getActiveIndex` non ne ha bisogno?

<details><summary>Risposta</summary>

Restituisce un numero, che è un valore primitivo e non si può modificare. Il chiamante riceve il valore e non ottiene alcun accesso alla variabile. Gli array e gli oggetti invece viaggiano per riferimento.

</details>

3. Perché caricare UI prima di Model non produce errori immediati, mentre caricare Model prima di Config sì?

<details><summary>Risposta</summary>

Il modello legge `Config.STEP_COUNT` nel corpo della IIFE, quindi durante il caricamento. L'interfaccia usa `Model` solo dentro funzioni chiamate più tardi. In entrambi i casi l'argomento vale `undefined`; cambia il momento in cui qualcuno ne legge una proprietà.

</details>

4. Come faresti convivere due drum machine nella stessa pagina partendo da questo codice?

<details><summary>Risposta</summary>

Trasformando le IIFE con stato in fabbriche con un nome, `creaModello(Config)`, `creaAudio()` e `creaUi(Config, modello, audio, radice)`, e chiamandole una volta per istanza. L'interfaccia dovrebbe anche cercare gli elementi dentro una radice ricevuta, perché gli `id` sono unici nel documento.

</details>

5. `Object.freeze(DrumMachine.Config)` renderebbe immutabile la configurazione?

<details><summary>Risposta</summary>

Solo al primo livello. Assegnare `STEP_COUNT` non avrebbe più effetto (in modo strict lancerebbe `TypeError`), ma `INSTRUMENT_NAMES.push('x')` riuscirebbe ancora, perché l'array è un oggetto distinto e non congelato. Anche la proprietà `DrumMachine.Config` resterebbe riassegnabile.

</details>

## Limite e passo successivo

Il module pattern risolve bene la collisione dei nomi e discretamente l'incapsulamento. Non risolve le dipendenze: esistono, sono scritte in fondo a ogni IIFE, ma nessuno le legge. L'ordine di caricamento resta una lista compilata a mano in un altro file, e il costo di mantenerla cresce con il numero dei moduli.

Il [modulo 06](06-amd-dipendenze-dichiarate.md) fa un solo passo in più: sposta quell'elenco dall'espressione finale a un dato che un programma può leggere. Da lì l'ordine si calcola.

## Fonti

- [MDN, Closures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures)
- [MDN, IIFE](https://developer.mozilla.org/en-US/docs/Glossary/IIFE)
- [MDN, Object.freeze](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze)
- [ECMAScript, specifica del linguaggio: Environment Records e ECMAScript Function Objects](https://tc39.es/ecma262/)
