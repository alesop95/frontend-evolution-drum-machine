---
titolo: Backbone, modelli osservabili e viste a eventi
parte: VI Le tappe ponte
tappa: Ponte B, fra 3 e 4
durata: 130
prerequisiti: [2, 5, 7]
covers-paths:
  - corso/tappe-ponte/b-backbone/index.html
  - corso/tappe-ponte/b-backbone/js/modelli.js
  - corso/tappe-ponte/b-backbone/js/orologio.js
  - corso/tappe-ponte/b-backbone/js/suoni.js
  - corso/tappe-ponte/b-backbone/js/viste.js
  - corso/tappe-ponte/b-backbone/js/app.js
  - corso/tappe-ponte/b-backbone/librerie/backbone.js
  - corso/tappe-ponte/b-backbone/prova.test.mjs
  - step3_commonjs_browserify/step3_commonjs_browserify/src/modules/ui.js
---

# 24. Backbone, modelli osservabili e viste a eventi

Come fa una vista a sapere che cosa è cambiato, senza ridisegnare tutto e senza che chi modifica lo stato debba conoscerla? Nella prima metà degli anni Dieci una risposta molto diffusa fu il modello osservabile: un oggetto che annuncia i propri cambiamenti. Questo ponte riscrive la drum machine con Backbone, smonta il suo sistema di eventi e arriva al punto in cui gli annunci diventano troppi per essere seguiti.

## Che cosa saprai fare

- Sostituire un render totale con aggiornamenti legati ai singoli attributi.
- Prevedere quali eventi emette `set`, in quale ordine, anche quando un ascoltatore chiama `set` a sua volta.
- Riconoscere una vista fantasma e spiegare chi la tiene in vita.
- Leggere una cascata di eventi e indicare dove l'ordine è una convenzione nascosta.
- Confrontare gli eventi espliciti di Backbone con il legame a due vie di AngularJS e Knockout.

## Il problema

La tappa 3 ha moduli, una build e un modello che si prova in Node. Il disegno, però, è ancora quello della tappa 0: chi cambia lo stato chiama `_render()`, e `_render()` ripassa ogni elemento.

```js title="step3_commonjs_browserify/step3_commonjs_browserify/src/modules/ui.js"
        step.addEventListener('click', function() {
          _Audio.trigger(Model.getSoundType(index));
          Model.toggleStep(index);
          _render();
        });
```

Ci sono due difetti distinti. Il primo è lo spreco: per accendere un punto si eseguono 49 `classList.toggle`, sedici per i punti, sedici per i passi, sedici per le spie e uno per il muto.

Il secondo è un obbligo che il linguaggio non controlla. Ogni gestore deve ricordarsi di chiamare `_render()`, e per farlo deve conoscere l'interfaccia. Il modello, l'unico a sapere quando qualcosa cambia davvero, non può dirlo a nessuno.

Backbone, uscito nell'ottobre 2010, propone una struttura piccola. I dati stanno in *modelli* e *collezioni* che emettono eventi. Le *viste* possiedono ciascuna un elemento della pagina, traducono i gesti in chiamate al modello e ascoltano il modello per aggiornarsi. Come si disegna lo decide il programmatore: il `render` predefinito non fa nulla.

## Lo stesso gesto, un solo aggiornamento

Ecco la vista di un passo. Ne esistono sedici, una per modello.

```js title="corso/tappe-ponte/b-backbone/js/viste.js"
    events: { 'click': 'tocca' },

    initialize: function () {
      this.listenTo(this.model, 'change:acceso', this.mostraAcceso);
      this.listenTo(this.model, 'change:attivo', this.mostraAttivo);
    },
```

L'hash `events` associa un evento del DOM al nome di un metodo. Backbone registra un gestore jQuery sull'elemento della vista e, quando la chiave contiene anche un selettore come in `'mousedown .knob'`, usa la delega: un gestore solo sul contenitore. `render` riempie l'elemento con un template di Underscore, cioè un testo HTML con segnaposto che `_.template` compila in una funzione. `<%- nome %>` inserisce il valore neutralizzando i caratteri speciali dell'HTML; `<%= nome %>` lo inserisce così com'è, e con dati altrui apre la porta a script estranei.

Il clic chiama `tocca` sul modello, e la vista non fa altro.

```js title="corso/tappe-ponte/b-backbone/js/modelli.js"
    inverti: function () {
      this.set('acceso', !this.get('acceso'));
    },

    /* "change:acceso" dice che cosa è cambiato, non perché: anche il muto lo provoca.
       L'anteprima sonora vuole solo il gesto, che ha quindi un evento suo. */
    tocca: function () {
      this.inverti();
      this.trigger('tocco', this);
    },
```

`set` emette `change:acceso`, la vista di quel passo lo riceve e aggiorna il proprio punto. Una seconda vista potrebbe ascoltare lo stesso modello senza che `tocca` cambi.

Ho contato le operazioni sostituendo i metodi del DOM con versioni che incrementano un contatore, in Chromium senza finestra, prima di un clic sul passo 1 e di un avanzamento dell'orologio.

| Macchina | Clic su un passo | Avanzamento della testina |
|---|---|---|
| Tappa 0 | 49 `toggle`, 2 scritture di testo | 49 `toggle`, 2 scritture di testo |
| Tappa 3 (riparata) | 49 `toggle`, 2 scritture di testo | 49 `toggle`, 2 scritture di testo |
| Ponte B | 1 attributo `class` letto e scritto | 4 attributi `class` letti e scritti, contatore del passo |

I quattro attributi dell'avanzamento sono passo e spia della posizione vecchia, passo e spia di quella nuova. La tabella conta chiamate, non millisecondi. Le modifiche reali del DOM durante l'avanzamento, contate con `MutationObserver`, sono 6 in tutti e tre i casi, perché `toggle` non tocca un attributo già corretto: si risparmia il lavoro per scoprire che non c'era niente da fare.

Il prezzo in byte invece si paga subito. I tre file di libreria pesano 132.891 byte, 46.092 dopo gzip al livello 9, contro 17.733 e 6.134 del codice dell'applicazione, non minificato. Due terzi della libreria compressa sono jQuery.

## Dentro Events e set

`Backbone.Events` è un gruppo di metodi che si può copiare in qualunque oggetto. `on` aggiunge a un registro, sotto il nome dell'evento, una voce con la funzione e il contesto; `off` toglie le voci corrispondenti; `trigger` le percorre e le chiama. Tutto è sincrono: quando `trigger` ritorna, ogni ascoltatore ha già finito.

Gli eventi di un modello raggiungono anche la collezione che lo contiene. `macchina.passi.on('tocco', ...)` riceve perciò il tocco di qualunque passo con una sola iscrizione.

Il metodo `set` fa quattro cose, in quest'ordine: chiede a `validate` se i valori vanno bene, quando si passa `{ validate: true }`; confronta ogni valore nuovo con quello corrente usando `_.isEqual`, che per gli oggetti guarda il contenuto; scrive tutti i valori; emette gli eventi.

```js title="corso/tappe-ponte/b-backbone/librerie/backbone.js"
      if (!silent) {
        if (changes.length) this._pending = options;
        for (var i = 0; i < changes.length; i++) {
          this.trigger('change:' + changes[i], this, current[changes[i]], options);
        }
      }
      // ...
      if (changing) return this;
      if (!silent) {
        while (this._pending) {
          options = this._pending;
          this._pending = false;
          this.trigger('change', this, options);
        }
      }
```

Prima un `change:nome` per ogni attributo cambiato, poi `change`. Un ascoltatore di `change:nome` può chiamare `set` sullo stesso modello: è un *cambiamento annidato*. Il `set` interno trova `changing` vero, emette i propri `change:nome`, lascia un segno in `_pending` e ritorna. Solo il `set` più esterno emette `change`, e lo ripete finché un ascoltatore di `change` continua a modificare qualcosa. Chi ascolta `change` vede quindi uno stato assestato; chi ascolta `change:nome` può essere chiamato a metà.

La macchina ne contiene uno. Premendo PLAY per la prima volta, `change:inRiproduzione` accende l'audio, che a sua volta scrive `audioAttivo`. Registrando i nomi con `on('all', ...)` si ottiene:

```text title="esempio"
change:passoAttivo, change:audioAttivo, change:inRiproduzione, change:avviata, change
```

`change:audioAttivo` compare prima di `change:inRiproduzione`, che lo ha causato. Gli ascoltatori dell'evento specifico vengono chiamati prima di quelli di `all`, quindi il set annidato si conclude mentre il diario non ha ancora annotato la causa.

## Viste fantasma e listenTo

Un'iscrizione è un riferimento. Dopo `modello.on('change', this.render, this)` il registro del modello contiene la vista, come contesto. Se si toglie l'elemento dalla pagina ma non l'iscrizione, il modello continua a raggiungere la vista: il *garbage collector*[^gc] non può liberarla, e a ogni cambiamento la vista ridisegna un elemento che nessuno vede. È una *vista fantasma*. Il danno cresce a ogni apertura e chiusura della stessa schermata.

[^gc]: Il meccanismo che recupera la memoria degli oggetti non più raggiungibili dal programma.

Con `on` il rimedio è ricordare ogni iscrizione e annullarla con gli stessi argomenti. La versione 0.9.9, del dicembre 2012, ha rovesciato la responsabilità: con `vista.listenTo(modello, nome, fn)` è chi ascolta a tenere l'elenco degli oggetti ascoltati, e `vista.stopListening()` li percorre tutti. Dalla stessa versione `remove()` di una vista chiama `stopListening()`.

Ho creato e rimosso cento viste sullo stesso passo nei due modi, poi ho cambiato il passo una volta. Con `on` restavano 100 iscrizioni e partivano 100 aggiornamenti; con `listenTo`, zero e zero.

Il meccanismo ha due confini. Non conosce i gestori registrati fuori dal DOM della vista: la manopola ascolta `document` durante il trascinamento, quindi `VistaCanale` ridefinisce `remove` e se ne occupa. E una vista non sa nulla delle viste che ha creato: `VistaMacchina` tiene un elenco di figlie e le rimuove una per una.

## La cascata

Seguiamo un colpo dell'orologio. `avanza` scrive `passoAttivo` sulla macchina. Un ascoltatore della macchina aggiorna la collezione, che scrive `attivo` su due passi. Ogni passo emette, e lo ascoltano due viste. Intanto la vista del trasporto aggiorna il contatore e `app.js` decide se suonare. Nessun punto del codice elenca questi effetti.

Il difetto serio è l'ordine. Alla partenza la macchina cambia tre attributi insieme.

```js title="corso/tappe-ponte/b-backbone/js/modelli.js"
      this.set({
        passoAttivo: -1,
        inRiproduzione: !this.get('inRiproduzione'),
        avviata: true
      });
```

A riposo il passo 0 è segnato come attivo e la sua spia è spenta perché la macchina è ferma. Se `inRiproduzione` precedesse `passoAttivo`, la vista del primo canale riceverebbe il suo evento quando il passo 0 è ancora attivo: accenderebbe la spia e la spegnerebbe subito dopo. L'occhio non vede nulla, ma un ascoltatore che inviasse una richiesta avrebbe agito su uno stato incoerente. La correttezza dipende dall'ordine delle chiavi in un oggetto letterale, e serve un commento per dirlo.

La causa è che lo stesso fatto è scritto in due posti: `passoAttivo` sulla macchina e `attivo` su ogni passo. La copia serve ad avere aggiornamenti mirati, e gli eventi la mantengono allineata, ma con un istante di ritardo. Moltiplicando modelli che si copiano a vicenda, si arriva a non saper prevedere l'effetto di un clic. È l'argomento con cui nel 2014 Facebook presentò Flux: aggiornamenti a cascata difficili da prevedere, da sostituire con dati che scorrono in una sola direzione. Il [modulo 25](25-react-classi-redux.md) parte da lì.

## Il legame a due vie

Negli stessi anni altre librerie toglievano anche il codice che collega modello e vista. Knockout, il cui archivio pubblico è del luglio 2010, e AngularJS, la cui versione 1.0 è del giugno 2012, scrivono il collegamento nell'HTML e lo fanno valere nei due sensi: il campo modifica il modello, il modello modifica il campo.

```html title="esempio"
<!-- AngularJS: nessun gestore da scrivere -->
<input type="range" min="60" max="200" ng-model="macchina.tempo">
<span>{{ macchina.tempo }}</span>

<!-- Knockout: macchina.tempo è un osservabile, cioè una funzione -->
<input type="range" min="60" max="200" data-bind="textInput: macchina.tempo">
<span data-bind="text: macchina.tempo"></span>
```

In Backbone le stesse righe costano un evento, un metodo che scrive e uno che rilegge. Il risparmio è reale, ma i due meccanismi sono molto diversi. Knockout avvolge ogni valore in un osservabile. Mentre calcola un'espressione annota gli osservabili letti, e così scopre le dipendenze da solo. L'idea tornerà, rielaborata, nei segnali del [modulo 26](26-segnali-compilatori.md).

AngularJS lascia i dati in oggetti ordinari, che non possono avvisare. Perciò confronta: a ogni evento gestito esegue un *ciclo digest*, in cui rivaluta le espressioni osservate e le paragona al valore precedente. Se un confronto fa scattare codice che modifica il modello, il giro ricomincia, finché tutto è fermo; oltre dieci giri lancia un errore. Il costo dipende dunque da quante espressioni sono osservate e non da quante sono cambiate, almeno un giro in più serve a verificare che tutto sia stabile, e una modifica fatta fuori dal suo contesto, per esempio in un `setInterval` del browser, non viene vista finché qualcuno non chiama `$apply`.

I due approcci non eliminano la cascata: anche un campo della pagina può darle inizio.

### Gli strumenti del tempo: Grunt e Gulp

Questo ponte ha otto tag `<script>`, il cui ordine è una dipendenza scritta a mano come nel modulo 05. Per unirli e comprimerli si usava un *task runner*, un esecutore di compiti. Con Grunt, la cui versione 0.4 è del febbraio 2013, un `Gruntfile` descrive i compiti come configurazione: file di ingresso, file di uscita, opzioni. Gulp, nato su npm nel luglio 2013, li descrive come codice, facendo passare i file in una catena di trasformazioni. Nessuno dei due, da solo, conosce le dipendenze fra i moduli: eseguono compiti, e uno dei compiti poteva essere Browserify.

## Esperimento guidato

Apri `corso/tappe-ponte/b-backbone/index.html` con un doppio clic e apri la console (F12). La pagina espone la macchina viva nella variabile `tamburo`.

1. Guarda gli eventi di un passo. Scrivi la riga seguente e clicca sul secondo passo: compaiono `change:acceso`, `change` e `tocco`. Poi clicca sull'icona del volume: molti `change:acceso`, nessun `tocco`. Se l'anteprima ascoltasse `change:acceso`, togliere il muto farebbe partire otto suoni insieme.

```js title="esempio"
tamburo.macchina.passi.on('all', function (nome, passo) { console.log(nome, passo.get('indice')); });
```

2. Cambia il modello senza toccare la pagina, con `tamburo.macchina.passi.at(1).inverti()`. Il punto cambia: la vista segue il modello, chiunque lo modifichi. Prova `tamburo.macchina.cambiaTempo(500)`: restituisce `false` e il tempo resta quello di prima.

3. Ricarica e crea cento fantasmi. L'ultima riga conta 100 chiamate da viste già rimosse; sostituendo la riga con `on` con `this.listenTo(this.model, 'change:acceso', this.conta)`, dopo aver ricaricato, non ne conta nessuna.

```js title="esempio"
var chiamate = 0, passo = tamburo.macchina.passi.at(1);
var Prova = Backbone.View.extend({
  initialize: function () { this.model.on('change:acceso', this.conta, this); },
  conta: function () { chiamate++; }
});
for (var i = 0; i < 100; i++) { new Prova({ model: passo }).remove(); }
passo.inverti();
chiamate;
```

4. Osserva lo stato a metà. Il blocco seguente crea due macchine senza vista e chiede a ciascuna quanti passi sono attivi nel momento in cui parte. Stampa 0 per la prima e 1 per la seconda: gli stessi valori, in ordine diverso.

```js title="esempio"
function spia(m) {
  m.on('change:inRiproduzione', function () { console.log(m.passi.where({ attivo: true }).length); });
  return m;
}
spia(new Tamburo.Macchina()).set({ passoAttivo: -1, inRiproduzione: true });
spia(new Tamburo.Macchina()).set({ inRiproduzione: true, passoAttivo: -1 });
```

5. Esegui le prove del modello da PowerShell, nella cartella `corso`: `node --test tappe-ponte/b-backbone/prova.test.mjs`. Leggi le prime righe del file: gli script classici vengono eseguiti nell'ordine di `index.html`, senza DOM. Le viste restano fuori, perché leggono i template dalla pagina.

## Errori frequenti

Modificare un oggetto contenuto in un attributo. `modello.get('lista').push(x)` cambia i dati senza passare da `set`, quindi nessuno viene avvisato; passare poi lo stesso array a `set` non aiuta, perché il confronto avviene fra l'array e sé stesso. Si scrive un array nuovo.

Usare `at` con l'indice -1. `Collection.at` conta gli indici negativi dal fondo, quindi restituisce l'ultimo passo. Qui -1 significa "nessuno": senza il controllo in `passoDaSuonare`, fermare la macchina con il passo 16 acceso farebbe sentire un colpo.

Lanciare un'eccezione in un ascoltatore. In Backbone 1.6.1 `set` non protegge il proprio stato interno: l'ho verificato con un ascoltatore di `change:a` che lancia, e dopo averlo tolto il modello non ha più emesso `change`, perché si credeva ancora dentro il primo `set`.

## Laboratorio

Costruisci il nucleo di Backbone in tre esercizi: un registro di eventi, `listenTo` e `stopListening`, un modello il cui `set` tratta bene i cambiamenti annidati. La prova verifica anche la memoria: chiede al motore di raccogliere gli oggetti inutili e controlla che una vista rimossa sparisca davvero mentre il modello è vivo.

```powershell title="esempio"
node --test laboratori/24-modello-osservabile/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/24-modello-osservabile/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Due indizi. Se `on` e `off` creano ogni volta una lista nuova, un avviso in corso continua a scorrere la vecchia e nessuno perde il turno. In `set` separa "sono il più esterno?" da "c'è qualcosa da annunciare?".

## Domande di verifica

1. Una vista ascolta `change`, un'altra `change:tempo`. Un solo `set` cambia tempo e muto. Quante volte viene chiamata ciascuna, e in quale ordine?

<details><summary>Risposta</summary>

Una volta ciascuna. Prima quella su `change:tempo`, perché tutti gli eventi per attributo precedono `change`. Entrambe leggono già i valori nuovi di tutti e due gli attributi, che vengono scritti prima di emettere.

</details>

2. Perché una vista tolta dalla pagina con `$el.remove()` può restare in memoria?

<details><summary>Risposta</summary>

Perché `$el` è il suo elemento, non la vista. Le iscrizioni sul modello conservano un riferimento alla vista, e finché il modello è raggiungibile lo è anche lei. Il metodo `remove()` della vista, invece, chiama anche `stopListening()`.

</details>

3. Che cosa paga il ciclo digest quando cambia un solo valore fra mille osservati?

<details><summary>Risposta</summary>

Rivaluta le espressioni osservate per trovare quella cambiata e poi compie almeno un altro giro, per accertarsi che l'aggiornamento non ne abbia cambiate altre. Backbone chiama soltanto chi si è iscritto a quell'attributo, ma l'iscrizione va scritta a mano.

</details>

4. Ascoltare sempre `change` invece di `change:nome` eliminerebbe gli stati a metà?

<details><summary>Risposta</summary>

Solo dentro un modello. `change` arriva quando quel modello è assestato, ma non dice nulla degli altri: fra la macchina e i suoi passi l'allineamento passa ancora per eventi successivi. Per avere un istante unico in cui tutto è coerente serve uno stato unico.

</details>

## Limite e passo successivo

Backbone ha dato all'interfaccia due regole che valgono ancora: lo stato sta fuori dal DOM, e chi lo cambia non conosce chi lo mostra. Restano a mano i collegamenti fra dato e pagina e lo smontaggio delle viste, e l'ordine degli effetti emerge soltanto eseguendo il programma.

Nel 2026 lo si incontra ancora nei progetti nati allora. WordPress, per esempio, distribuisce Backbone 1.6.1 e lo usa nelle schermate dei file multimediali e della personalizzazione dei temi. Per un progetto nuovo oggi non lo sceglierei, ma il suo meccanismo è ovunque: un archivio con un metodo di iscrizione è ciò che il [modulo 15](15-motore-audio-store-esterno.md) costruisce fuori da React.

Il [modulo 08](08-es-modules-webpack.md) riprende il filo dei moduli, lasciato alla tappa 3. Il filo della vista prosegue con React, che rovescia la domanda: invece di chiedere quale pezzo aggiornare dopo ogni evento, si descrive l'interfaccia intera a partire dallo stato e si lascia a una libreria la ricerca delle differenze.

## Fonti

- [Backbone.js, documentazione e registro delle versioni](https://backbonejs.org/) (0.1.0 del 13 ottobre 2010, 0.9.9 del 13 dicembre 2012)
- [Underscore.js, template](https://underscorejs.org/#template)
- [jQuery, .on() e la delega](https://api.jquery.com/on/)
- [AngularJS 1.0, annuncio di Google](https://developers.googleblog.com/en/better-web-templating-with-angularjs-10/)
- [AngularJS, guida agli scope](https://docs.angularjs.org/guide/scope)
- [Knockout, come vengono scoperte le dipendenze](https://knockoutjs.com/documentation/computed-dependency-tracking.html)
- [React, Flux: An Application Architecture for React, 2014](https://16.reactjs.org/blog/2014/05/06/flux.html)
- [Grunt, Getting started](https://gruntjs.com/getting-started)
- [Gulp, Quick start](https://gulpjs.com/docs/en/getting-started/quick-start)
- [WordPress, elenco degli script distribuiti](https://github.com/WordPress/wordpress-develop/blob/trunk/src/wp-includes/script-loader.php)
- [MDN, MutationObserver](https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver)
