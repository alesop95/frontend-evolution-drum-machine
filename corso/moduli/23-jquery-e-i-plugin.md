---
titolo: jQuery e i plugin
parte: VI Le tappe ponte
tappa: Ponte A, fra 0 e 1
durata: 100
prerequisiti: [1, 2]
covers-paths:
  - tappe-ponte/a-jquery/index.html
  - tappe-ponte/a-jquery/due-macchine.html
  - tappe-ponte/a-jquery/js/jquery.drummachine.js
  - tappe-ponte/a-jquery/js/avvio.js
  - tappe-ponte/a-jquery/js/due-macchine.js
  - tappe-ponte/a-jquery/aggiunte.css
  - step0_vanilla/step0_vanilla/script.js
---

# 23. jQuery e i plugin

Che cosa si guadagnava, attorno al 2010, passando da `$` invece di scrivere direttamente contro il DOM? Questo modulo riparte dalla tappa 0, dagli eventi del modulo 02, e riscrive la drum machine come l'avrebbe fatta un professionista attorno al 2012: un plugin jQuery. Smonta la libreria nei suoi tre meccanismi, la collezione, la delega e i dati legati agli elementi, e arriva al punto in cui smette di aiutare: lo stato dell'applicazione finisce dentro la pagina.

## Che cosa saprai fare

- Dire quali differenze fra browser jQuery nascondeva e con quale API nativa si coprono oggi.
- Spiegare come una collezione porta avanti una catena, e quando un metodo la interrompe.
- Seguire un evento delegato dal bersaglio al contenitore, compreso che cosa ferma `stopPropagation`.
- Leggere e scrivere un plugin con opzioni, comandi e un'istanza per elemento.
- Riconoscere uno stato che vive nel DOM e prevedere come si rompe.

## Il problema

La tappa 0 è scritta con `querySelectorAll`, `classList` e `addEventListener`, e gira ovunque. Nel 2006 non sarebbe bastato. La specifica che definisce `querySelectorAll` è diventata una raccomandazione del W3C[^w3c] nel 2013, e MDN considera quel metodo disponibile in tutti i browser principali dal 2015, `classList` dal 2017.

[^w3c]: World Wide Web Consortium, l'organismo che pubblica molte delle specifiche del web.

Il guaio maggiore era che i browser facevano la stessa cosa in modi diversi. Il sorgente di jQuery 1.7.2, del marzo 2012, li elenca uno per uno. Se manca `addEventListener` usa `attachEvent`, il modello di eventi di Internet Explorer. Se l'evento non ha `target` legge `srcElement`. Per fermare la risalita chiama `stopPropagation` e imposta anche `cancelBubble`; per annullare l'azione predefinita imposta anche `returnValue`. Un'intera sezione simula la risalita di `submit` e `change` dove il browser non la prevedeva.

Senza una libreria, ogni pagina doveva ripetere questi rami. jQuery, presentata da John Resig nel gennaio 2006 e arrivata alla versione 1.0 il 26 agosto dello stesso anno, li raccoglieva dietro una sola interfaccia. Il secondo guadagno era lo stile: cercare qualcosa e agire su tutto ciò che si è trovato, in una riga.

## La collezione è un oggetto

`$('.step')` non restituisce un elemento, e neppure la `NodeList` del modulo 01. Restituisce una *collezione*: un oggetto con `length`, gli elementi agli indici 0, 1, 2 e un prototipo comune pieno di metodi. Quel prototipo si chiama `$.fn`.

Da qui discendono due regole. La prima è l'*iterazione implicita*: un metodo che scrive agisce su tutti gli elementi, senza un ciclo visibile. La seconda è la *catena*: lo stesso metodo termina restituendo `this`, quindi se ne può chiamare subito un altro.

```js title="esempio"
$.fn.addClass = function (nome) {
  return this.each(function () { this.classList.add(nome); });
};
```

I metodi che leggono fanno eccezione, perché devono restituire un valore: `.text()` senza argomenti dà una stringa e la catena finisce. `.find()` e `.eq()` restituiscono invece una collezione nuova, più stretta, e la catena prosegue su quella.

Una collezione vuota è valida. `$('.assente').addClass('x')` non fa niente e non segnala niente: nessun errore se l'elemento manca, ma neppure se il selettore contiene un errore di battitura. Con l'API nativa, `document.querySelector('.assente').classList` si ferma subito.

La funzione `$` ha altri usi. Con del testo HTML crea elementi, con una funzione aspetta che il documento sia pronto. È così che la pagina si avvia:

```js title="tappe-ponte/a-jquery/js/avvio.js"
$(function () {
  $('#drum-machine').drumMachine();
});
```

E la creazione degli elementi, che nella tappa 0 occupa decine di righe di `createElement`, diventa una descrizione:

```js title="tappe-ponte/a-jquery/js/jquery.drummachine.js"
        return $('<div class="tune"></div>')
          .append('<div class="light tune-element"></div>')
          .append($('<div class="label tune-element"></div>').text(nome))
```

Il nome dello strumento passa da `.text()` e non viene unito alla stringa HTML. Le opzioni arrivano da fuori: un nome che contiene un tag verrebbe interpretato come markup, e potrebbe eseguire codice. Il modulo 20 riprende il problema.

## La delega degli eventi

Nel modulo 02 hai visto che un clic non resta sull'elemento colpito: risale l'albero, dal bersaglio alla radice. È il *bubbling*. La *delega* lo sfrutta. Si registra un solo gestore sul contenitore, e quando l'evento arriva si guarda da dove è partito.

```js title="tappe-ponte/a-jquery/js/jquery.drummachine.js"
      this.$radice
        .on('click' + this.spazio, '.step', function () {
          macchina.commuta($(this).data('passo'));
        })
```

Seguiamo un clic sul puntino di un tasto. Il bersaglio è `.dot`, che non corrisponde a `.step`. jQuery sale da `evento.target` verso l'elemento su cui è registrato il gestore, e per ogni nodo prova i selettori: il genitore è un `.step`, quindi il gestore entra in una coda insieme a quel nodo. Arrivata al contenitore, la libreria aggiunge in fondo i gestori diretti ed esegue la coda. In ogni gestore `this` è il nodo che corrisponde al selettore, mentre `evento.target` resta il puntino.

Tre conseguenze. I tasti possono nascere dopo la registrazione, perché il selettore si valuta al momento del clic. L'ordine segue la profondità: il gestore del nodo più interno viene prima, anche se è stato registrato per ultimo. E `stopPropagation` ha due livelli. Dentro la coda ferma i nodi più esterni, ma lascia finire gli altri gestori dello stesso nodo; nel DOM impedisce all'evento vero di salire oltre il contenitore.

Vale anche il contrario: se un altro script ferma l'evento prima che arrivi al contenitore, la delega non lo vede mai. L'elemento tace per colpa di codice che sta altrove.

La forma `.on(evento, selettore, gestore)` è della versione 1.7, novembre 2011, e ha riunito tre metodi precedenti, `bind`, `delegate` e `live`. Il testo dopo il punto nel nome dell'evento è uno *spazio dei nomi*. Serve a togliere i propri gestori senza toccare quelli degli altri, ed è indispensabile su `document`, che è di tutti. La manopola registra il movimento solo mentre la si trascina:

```js title="tappe-ponte/a-jquery/js/jquery.drummachine.js"
        .on('mouseup' + spazio, function () {
          $(document).off(spazio);
        });
```

La tappa 0 teneva invece su `document` trentadue ascoltatori sempre attivi, due per manopola.

## Un plugin, due macchine

Un plugin è una funzione aggiunta a `$.fn`. Dentro, `this` è la collezione su cui è stata chiamata.

```js title="tappe-ponte/a-jquery/js/jquery.drummachine.js"
    return this.each(function () {
      if (!$.data(this, NOME)) {
        $.data(this, NOME, new Macchina(this, $.extend({}, $.fn[NOME].defaults, opzioni)));
      }
    });
```

In poche righe ci sono quattro convenzioni dell'epoca. `$.extend` copia in un oggetto vuoto i valori predefiniti e poi le opzioni: chi chiama indica soltanto ciò che cambia, e i predefiniti restano intatti. L'istanza viene conservata con `$.data`, legata all'elemento. Chiamare il plugin due volte non crea una seconda macchina sullo stesso elemento. E `return this.each(...)` conserva la catena.

I comandi passano dallo stesso nome, come stringhe: `$('#drum-machine').drumMachine('avvia')`. `$.fn` è condiviso da tutti i plugin della pagina, e la guida ufficiale raccomanda di occuparne un solo posto. Il prezzo è che un nome sbagliato si scopre soltanto eseguendolo.

La tappa 0 non può stare due volte nella stessa pagina: le variabili sono globali e gli elementi si cercano per `id`. Qui lo stato è nell'istanza e ogni ricerca parte dalla radice.

```js title="tappe-ponte/a-jquery/js/due-macchine.js"
  $prima.drumMachine();
  $seconda.drumMachine({ bpm: 90, ritmo: [0, 3, 6, 10, 12] });
```

Anche il CSS si rivela legato a una sola macchina: `style.css` usa selettori come `#controls`, e un `id` non si ripete. Per questo `due-macchine.html` carica `aggiunte.css`, con le stesse regole scritte per classe.

Il plugin è avvolto in una funzione eseguita subito, che riceve `jQuery` e lo chiama `$`. Il modulo 05 spiega come funziona quella forma; qui basta la ragione. Il nome globale `$` era conteso da altre librerie, e `$.noConflict()` lo restituisce a chi lo aveva prima. Un plugin che usa il `$` globale a quel punto si rompe, uno che lo riceve come parametro no.

## Lo stato finisce nel DOM

Ecco lo stesso gesto, accendere un passo. Nella tappa 0:

```js title="step0_vanilla/step0_vanilla/script.js"
  selectedSteps[idx] = !selectedSteps[idx];
// ...
  if (selectedSteps[idx]) {
    triggerSound(idx);
  }
// ...
  render();
```

Nel ponte:

```js title="tappe-ponte/a-jquery/js/jquery.drummachine.js"
      $punto = this.$punti.eq(passo).toggleClass('clicked');
      this.accendiAudio();
      if ($punto.hasClass('clicked')) {
        this.suona(passo);
      }
```

L'array `selectedSteps` non c'è più, e neppure `render()`. La classe CSS è insieme il disegno e il dato. Il vantaggio è reale: non esiste un modello che possa trovarsi in disaccordo con lo schermo. Anche l'orologio legge da lì:

```js title="tappe-ponte/a-jquery/js/jquery.drummachine.js"
      if (!this.inMuto() && this.$punti.eq(this.attivo).hasClass('clicked')) {
        this.suona(this.attivo);
      }
```

Ora però la domanda "quali passi sono accesi?" ha per risposta una ricerca nella pagina. Chiunque scriva `$('.dot').removeClass('clicked')`, magari per un effetto grafico, cancella il ritmo. Rinominare una classe nel CSS rompe la musica. E il ritmo non si prova senza un DOM: la prova di questo ponte copre le funzioni pure e il protocollo del plugin, il resto chiede un browser.

Il resto dello stato è sparso. L'angolo di una manopola è in `.data('gradi')`, il tempo è nel valore del cursore, il muto è la classe di un'icona, i passi messi da parte durante il muto sono una collezione conservata in `.data('accesi')`. Ogni scelta presa da sola è comoda. Insieme fanno un programma il cui stato non si può stampare, copiare o salvare senza interrogare cinque punti della pagina.

Su `.data()` c'è un equivoco frequente. Gli attributi `data-*` vengono letti una volta, come valori iniziali, e convertiti: `data-passo="3"` diventa il numero 3. Da quel momento il valore vive in una memoria interna di jQuery, e modificarlo non tocca l'attributo.

La libreria non lo imponeva: nulla impediva di tenere un array nell'istanza e una funzione che ridisegna. Ma jQuery offriva strumenti eccellenti per modificare la pagina e nessuno per il modello, e, come lettura dell'autore, la strada più corta finiva per diventare l'architettura.

## Il costo, e che cosa resta nel 2026

La libreria consegnata, jQuery 4.1.0 minificata, pesa 79,0 kB, 27,6 kB compressi; il plugin, non minificato, 14,8 kB e 4,4 kB. La tappa 0 intera sta in 21,8 kB e 5,7 kB. Misure con gzip al livello 9 di Node, file per file.

C'era poi un costo di organizzazione. Gli script sono globali e il loro ordine è scritto a mano nella pagina: la libreria, poi i plugin, poi l'avvio. Concatenarli in un file solo riduce le richieste ma non toglie il vincolo. Il punto e virgola in testa al plugin serve lì: protegge da un file precedente rimasto senza.

Intanto le differenze fra browser si sono ridotte, e la piattaforma ha assorbito le idee.

| jQuery | Oggi, senza libreria |
|---|---|
| `$('.step')` | `document.querySelectorAll('.step')` |
| `.addClass()`, `.toggleClass()` | `classList` |
| `.on('click', '.step', f)` | `addEventListener` con `evento.target.closest('.step')` |
| `$.extend({}, a, b)` | `{ ...a, ...b }` |
| `$.ajax()` | `fetch()` |

Le righe non sono equivalenti fino in fondo. `closest` trova solo il nodo più vicino e può uscire dal contenitore, quindi serve un controllo con `contains`. `fetch` non considera un errore la risposta 404, mentre `$.ajax` chiama il gestore di errore. I *Deferred*, su cui `$.ajax` si appoggia dalla versione 1.5, sono parenti delle Promise del linguaggio: per codice nuovo si usano quelle.

Il progetto è vivo. jQuery 4.0.0 è uscita il 17 gennaio 2026: ha abbandonato Internet Explorer 10 e precedenti, ha tolto funzioni ormai native come `$.isArray` e `$.trim`, ed è scritta in moduli ES. La 4.1.0, del 17 novembre, è quella usata qui, e nello stesso giorno la 3.8.0 ha chiuso lo sviluppo del ramo 3. Ho scelto la versione corrente perché l'API dell'epoca è rimasta: `.on` con delega, spazi dei nomi, `.data`, `$.extend`, `$.fn`. Per verificarlo ho sostituito il file della libreria con la 1.7.2, la 1.12.4 e la 3.7.1. Il plugin, senza una modifica, supera le stesse prove automatiche nel browser, confronto pixel con la tappa 0 compreso.

La incontrerai ancora. W3Techs, il 24 dicembre 2026, la rileva nel 61,2% dei siti esaminati, e fra questi il 16,5% usa ancora il ramo 1. Bootstrap l'ha tolta dalle dipendenze con la versione 5, nel maggio 2021, ma se la trova nella pagina registra ancora i propri componenti in `$.fn`. Per una pagina nuova raramente serve; dove c'è già, conviene conoscerla prima di decidere se toglierla.

## Esperimento guidato

1. Apri `corso/tappe-ponte/a-jquery/index.html` con un doppio clic. Nella console esegui `$('.step').length`, poi `$('.step').addClass('x').removeClass('x') instanceof $`. La seconda risposta è `true`: alla fine della catena hai ancora una collezione.

2. Esegui `$('#drum-machine').drumMachine('ritmo')`: ottieni gli otto passi del motivo iniziale. Premi Play e, mentre suona, esegui `$('.dot').removeClass('clicked')`. La macchina tace e `ritmo` risponde `[]`. Hai cancellato i dati con un'istruzione che parla di aspetto.

3. Ricarica e prova la stessa cosa nella tappa 0, con `document.querySelectorAll('.dot').forEach(d => d.classList.remove('clicked'))` mentre suona. Alla battuta successiva i punti tornano, perché `render()` li ridisegna dall'array. Qui lo schermo è una conseguenza, nel ponte è la fonte.

4. Torna al ponte ed esegui `$('.step').eq(5).on('click.prova', e => e.stopPropagation())`. Il sesto tasto smette di rispondere, senza errori: l'evento non arriva più al contenitore, dove aspetta la delega. Ripristinalo con `$('.step').eq(5).off('.prova')`.

5. Esegui `$('.step').eq(3).data('passo', 9)` e clicca il quarto tasto: si accende il decimo. L'attributo nell'ispettore dice ancora `data-passo="3"`. Dato e attributo si sono separati.

6. Apri `due-macchine.html` e avvia entrambe. Poi esegui `$('.drum-machine').drumMachine('tempo', 140)`: una sola chiamata cambia il tempo a tutte e due. `$('.drum-machine').drumMachine('tempo')` restituisce invece un numero solo, quello della prima.

## Errori frequenti

Usare `.eq(-1)` per dire "nessuno". Gli indici negativi contano dalla fine, quindi si ottiene l'ultimo elemento. La testina ferma vale -1, e senza il controllo in `mostra` si accenderebbe il sedicesimo tasto.

Unire le opzioni in profondità quando contengono liste. `$.extend(true, {}, { ritmo: [0, 2, 4, 6] }, { ritmo: [1] })` produce `[1, 2, 4, 6]`, perché gli array vengono uniti indice per indice. Il plugin usa la forma piatta, che sostituisce la lista.

Scrivere `valore || predefinito` con i numeri. Una manopola a zero gradi vale falso, e `data('gradi') || -30` la farebbe saltare indietro. Il plugin scrive il valore iniziale alla creazione.

Dimenticare la distruzione. Togliere l'elemento dalla pagina non ferma il `setInterval` e non stacca i gestori registrati su `window`. Serve un comando esplicito, qui `distruggi`.

## Laboratorio

La cartella è `laboratori/23-mini-jquery/`. Nel primo esercizio scrivi `$`: collezioni, catena, iterazione implicita, dati legati agli elementi, plugin in `$.fn`. Nel secondo aggiungi `on` e `off`, con la risalita dal bersaglio e gli spazi dei nomi. La prova fornisce un DOM finto di poche righe, quindi non serve un browser.

Il punto delicato è `stopPropagation`. Se registri un ascoltatore nativo per ogni chiamata a `on`, due gestori delegati sullo stesso contenitore non sanno nulla l'uno dell'altro: girano nell'ordine di registrazione e il primo non può fermare il secondo. Serve una coda unica, ordinata per profondità.

Da `corso/`:

```powershell title="esempio"
node --test laboratori/23-mini-jquery/prova.test.mjs
```

Per eseguire la soluzione di riferimento:

```powershell title="esempio"
$env:SOLUZIONE=1; node --test laboratori/23-mini-jquery/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

## Domande di verifica

1. Perché `.addClass()` si può concatenare e `.text()` senza argomenti no?

<details><summary>Risposta</summary>

Il primo scrive, e termina restituendo la collezione su cui è stato chiamato. Il secondo legge e deve restituire il testo, che è una stringa e non ha i metodi di `$.fn`.

</details>

2. In un gestore delegato su `.step`, un clic sul puntino dà a `this` e a `evento.target` due valori diversi. Quali?

<details><summary>Risposta</summary>

`evento.target` è il puntino, l'elemento più interno colpito. `this` è il tasto, cioè il nodo che corrisponde al selettore, trovato risalendo. Leggere `data-passo` da `evento.target` funzionerebbe solo cliccando fuori dal puntino.

</details>

3. Due gestori delegati sullo stesso contenitore, uno per `.step` registrato per primo e uno per `.dot`. Il secondo chiama `stopPropagation`. Che cosa succede cliccando un puntino?

<details><summary>Risposta</summary>

Viene eseguito soltanto quello di `.dot`. La coda segue la profondità, quindi il puntino precede il tasto malgrado l'ordine di registrazione, e la chiamata ferma i nodi più esterni.

</details>

4. Come cambieresti il plugin perché cancellare una classe non cancelli il ritmo?

<details><summary>Risposta</summary>

Terrei nell'istanza un array di sedici booleani, modificato soltanto da `commuta`, `ritmo` e `muto`, e farei scrivere le classi a `mostra` partendo da quell'array. L'orologio leggerebbe l'array. È il modello della tappa 0, chiuso però dentro un'istanza.

</details>

## Limite e passo successivo

jQuery ha risolto le differenze fra browser e ha dato al codice della pagina una forma riusabile, il plugin. Restano aperti due problemi. Il primo è lo stato, che non ha un posto proprio: un ponte successivo, Backbone, gliene darà uno, e React toglierà di mezzo l'aggiornamento manuale della vista. Il secondo è l'organizzazione: tutto passa da nomi globali e da un ordine di script scritto a mano.

La funzione che avvolge il plugin contiene già metà della risposta al secondo. Il [modulo 05](05-closure-module-pattern.md) la prende da sola, senza libreria, e ne fa un confine attorno allo stato.

## Fonti

- [jQuery, jQuery 1.0](https://blog.jquery.com/2006/08/26/jquery-10/)
- [jQuery, jQuery 1.7 Released](https://blog.jquery.com/2011/11/03/jquery-1-7-released/)
- [jQuery, jQuery 4.0.0](https://blog.jquery.com/2026/01/17/jquery-4-0-0/)
- [jQuery, jQuery 4.1.0 and 3.8.0 Released](https://blog.jquery.com/2026/11/17/jquery-4-1-0-and-3-8-0-released-passing-the-torch/)
- [jQuery API, .on()](https://api.jquery.com/on/), [.data()](https://api.jquery.com/data/), [jQuery.ajax()](https://api.jquery.com/jQuery.ajax/) e [jQuery.noConflict()](https://api.jquery.com/jQuery.noConflict/)
- [jQuery Learning Center, How to Create a Basic Plugin](https://learn.jquery.com/plugins/basic-plugin-creation/)
- [W3C, Selectors API Level 1](https://www.w3.org/TR/selectors-api/)
- [MDN, Element.closest](https://developer.mozilla.org/en-US/docs/Web/API/Element/closest), [Element.classList](https://developer.mozilla.org/en-US/docs/Web/API/Element/classList), [Document.querySelectorAll](https://developer.mozilla.org/en-US/docs/Web/API/Document/querySelectorAll) e [fetch](https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch)
- [Bootstrap, Bootstrap 5](https://blog.getbootstrap.com/2021/05/05/bootstrap-5/) e [JavaScript](https://getbootstrap.com/docs/5.3/getting-started/javascript/)
- [W3Techs, Usage statistics of jQuery](https://w3techs.com/technologies/details/js-jquery)
