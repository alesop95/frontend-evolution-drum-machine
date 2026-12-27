---
titolo: Componenti server, payload e streaming
parte: III React e rendering
tappa: 8
durata: 130
prerequisiti: [9, 10, 11, 12]
covers-paths:
  - step8_rsc_streaming/step8_rsc_streaming/app/page.jsx
  - step8_rsc_streaming/step8_rsc_streaming/components/PresetsPanel.jsx
  - step8_rsc_streaming/step8_rsc_streaming/components/PresetButton.jsx
  - step8_rsc_streaming/step8_rsc_streaming/components/BuildInfo.jsx
  - step8_rsc_streaming/step8_rsc_streaming/components/DrumMachineClient.jsx
  - step8_rsc_streaming/step8_rsc_streaming/next.config.js
---

# 13. Componenti server, payload e streaming

Fin qui l'unità di decisione è stata la pagina: resa nel browser, sul server o alla build, e spedita intera. Che cosa cambia se la decisione scende al singolo componente? Questo modulo separa due idee che arrivano spesso insieme: i componenti server, che decidono dove gira il codice, e lo streaming, che decide quando parte l'HTML. La tappa 8 le usa entrambe, ma in produzione una delle due non entra mai in funzione.

## Che cosa saprai fare

- Tracciare il confine fra moduli server e moduli client, e distinguerlo dall'albero dei componenti.
- Leggere un payload RSC e dire che cosa è codice, che cosa è dato.
- Stabilire quali props possono attraversare il confine.
- Seguire una risposta in streaming con segnaposto e contenuti fuori ordine.
- Trattare il confine come una frontiera di sicurezza.

## Il problema

Restano due costi. Il primo è il codice: con SSR e con la generazione statica anche un componente senza interazione, come un riquadro con la versione, viene scaricato ed eseguito di nuovo nel browser. Se per scrivere quel riquadro serve una libreria di formattazione, il visitatore scarica anche quella.

Il secondo è l'attesa. `renderToString` restituisce una stringa quando è completa. Se i preset arrivano da un database in 100 ms e il resto è pronto subito, tutto aspetta 100 ms. La parte lenta decide per l'intera pagina.

## Componenti server e componenti client

Un *componente server*, o RSC[^rsc], viene eseguito soltanto sul server. Può essere asincrono, leggere un database, usare una chiave segreta. Non può avere stato, effetti o gestori di eventi, perché nel browser non esisterà.

Un *componente client* sta in un modulo che comincia con `'use client'`, o è importato da uno di questi. Il nome inganna: viene eseguito anche sul server, per produrre l'HTML iniziale, e poi nel browser per la hydration. È il componente ordinario dei moduli precedenti. "Client" significa "anche nel client".

| | Componente server | Componente client |
|---|---|---|
| Eseguito sul server | sì, alla build o alla richiesta | sì, per l'HTML iniziale |
| Eseguito nel browser | mai | sì |
| Codice nel pacchetto | no | sì |
| Stato, effetti, eventi | no | sì |
| `async`, database, segreti | sì | no |

### Il confine sta fra i moduli

`'use client'` non marca un componente, marca un punto nel grafo delle importazioni. Da quel file in poi, tutto ciò che viene importato entra nel pacchetto del browser. Non serve quindi ripeterlo in ogni file, e basta un'importazione sbagliata per portarci dentro molto più del previsto.

L'albero dei componenti è un'altra cosa. Un componente client non può importare un componente server e conservarlo tale, ma può riceverlo già pronto come prop:

```jsx title="step8_rsc_streaming/step8_rsc_streaming/app/page.jsx"
      <DrumMachineClient defaultPattern={[0,4,8,12,2,6,10,14]} defaultBpm={120}>
        {/* ... */}
        <Suspense fallback={<div className="preset-loading">Caricamento preset...</div>}>
          <PresetsLoader/>
        </Suspense>

      </DrumMachineClient>
```

`page.jsx` è un modulo server e importa entrambi. Esegue `PresetsLoader`, e passa il risultato a `DrumMachineClient` come `children`. La drum machine decide dove metterlo, senza sapere che cosa sia né come sia stato ottenuto.

### Il payload

Il server non può mandare al browser la funzione `PresetsPanel`. Manda il suo risultato in un formato serializzato, il *payload RSC*. Questa riga viene dalla risposta della tappa, abbreviata e ripulita dagli escape:

```text
d:I[4696,["931","static/chunks/app/page-f830d1bd07e3f8e0.js"],"default"]
7:["$","div",null,{"className":"preset-bar","children":[
    ["$","span",null,{"className":"ctrl-label","children":"Preset:"}],
    [["$","$Ld","Classic",{"name":"Classic","pattern":[0,4,8,12,2,6,10,14]}], ...]]}]
```

Leggiamola.

1. La riga `7` è un elemento, come quelli del modulo 9: tipo `div`, chiave nulla, props. Di `PresetsPanel` non c'è traccia, resta solo ciò che ha restituito.
2. `$Ld` è un riferimento alla riga `d`. Al posto del componente client c'è un segnaposto.
3. La riga `d` dice da quale file caricare quel componente. È `PresetButton`.
4. `name` e `pattern` sono le props che attraversano il confine, in chiaro.

Al primo caricamento la risposta contiene l'HTML, per la visualizzazione immediata, e il payload, dentro elementi `script`, per ricostruire l'albero. Il contenuto dei componenti server viaggia dunque due volte. Nella risposta della tappa la frase "Zero hydration per il Server" compare in due punti, nel markup e nel payload. Con testi lunghi il peso si sente, anche se la compressione attenua le ripetizioni.

Nelle navigazioni successive arriva solo il payload, e React lo riconcilia con l'albero esistente conservando lo stato dei componenti client. È il vantaggio rispetto a sostituire frammenti di HTML.

### Quanto JavaScript si risparmia

Il codice di `PresetsPanel` e `BuildInfo` non è nei file inviati al browser: l'ho cercato nella cartella `.next/static`, e la classe `preset-bar` vi appare solo nel foglio di stile. L'affermazione della tappa è corretta. Il totale racconta un'altra storia (metodo in `misure/tappe-5-8.md`):

| Tappa | Dichiarato | Gzip misurato | Codice della pagina, grezzo |
|---|---|---|---|
| 5 | ~150 KB | 49,0 kB | - |
| 7 | ~80 KB | 90,1 kB | 8.125 byte |
| 8 | ~60 KB | 90,1 kB | 8.310 byte |

La tappa 8 non è più leggera della 7: il codice della pagina cresce di 185 byte. I due componenti rimasti sul server erano minuscoli, e per far funzionare i preset si sono aggiunti un bottone client e un ascoltatore di eventi. Il risparmio è reale quando sul server restano dipendenze pesanti o molto markup senza interazione. In un'interfaccia quasi tutta interattiva non c'è molto da togliere.

### Il confronto con le isole

Astro parte dall'ipotesi opposta. I componenti producono solo HTML e CSS, e diventa interattivo, un'*isola*, soltanto quello che riceve una direttiva come `client:load` o `client:visible`, che stabilisce anche quando caricarlo. Una pagina senza isole non spedisce JavaScript dei componenti, mentre qui il runtime di React e dell'App Router c'è sempre. In cambio le isole sono alberi separati, senza un contesto React comune. Per un sito di contenuti è spesso un vantaggio; per la drum machine, che è un'unica grande isola, cambierebbe poco.

## Che cosa può attraversare il confine

Le props verso un componente client vengono serializzate. La domanda da farsi è: ha senso ricostruire questo valore in un altro processo?

- Passano: stringhe, numeri, booleani, `null`, `undefined`, `bigint`, `Date`, array, `Map`, `Set`, array tipizzati, oggetti semplici, promesse, elementi JSX.
- Passano anche le Server Function, funzioni marcate con `'use server'`. Al browser arriva un riferimento con cui chiamarle.
- Non passano: le altre funzioni, le classi, le loro istanze, gli oggetti con prototipo nullo, i simboli non registrati con `Symbol.for`.

Il divieto sulle funzioni spiega la struttura dei preset. `PresetsPanel` gira sul server e non può scrivere `onClick`. La tappa introduce quindi una foglia client:

```jsx title="step8_rsc_streaming/step8_rsc_streaming/components/PresetButton.jsx"
export default function PresetButton({ name, pattern }) {
  const handleClick = () => {
    window.dispatchEvent(new CustomEvent('load-preset', { detail: pattern }));
  };
```

`DrumMachineClient` ascolta `load-preset` su `window`. Funziona, ma il legame è un nome globale: due drum machine sulla pagina reagirebbero entrambe, e nulla segnala un errore di battitura. Poiché bottone e drum machine sono tutti e due componenti client, esiste una via interna a React. `DrumMachineClient` può avvolgere `children` in un provider di contesto con dentro `loadPreset`, e `PresetButton` leggerlo con `useContext`. La funzione non attraversa il confine, perché nasce e resta nel browser.

## Suspense e lo streaming

`<Suspense>` dichiara che una parte dell'albero può non essere pronta, e che cosa mostrare intanto. Con un renderer capace di trasmettere, il server spedisce subito tutto il resto, il *guscio*, con i segnaposto al posto delle parti in attesa. La connessione resta aperta. Quando un dato arriva, parte un blocco con il contenuto e una piccola istruzione che lo mette al suo posto.

Nella tappa le informazioni impiegano 50 ms e i preset 100. Con la rotta resa dinamica, una risposta osservata in locale arriva così:

| Arrivo | Contenuto |
|---|---|
| 81 ms | guscio, 11.044 byte, con "Caricamento info..." e "Caricamento preset..." |
| 122-139 ms | informazioni, payload e HTML |
| 187 ms | preset, payload e HTML |

Nella pagina compaiono frammenti di questo tipo, qui semplificati:

```html title="esempio"
<!--$?--><template id="B:1"></template><div class="preset-loading">Caricamento preset...</div><!--/$-->

<!-- più tardi, in fondo al documento -->
<div hidden id="S:1"><div class="preset-bar">...</div></div>
<script>$RC("B:1", "S:1")</script>
```

1. `B:1` segna il punto del confine e i commenti ne delimitano l'estensione.
2. Il contenuto arriva in fondo al documento, in un elemento nascosto. L'HTML si può solo accodare: non si torna indietro a riscrivere.
3. `$RC` trova il confine, toglie il segnaposto e sposta i nodi.

Poiché ogni blocco porta l'identificatore della destinazione, l'ordine di arrivo è libero. Se i preset fossero pronti prima delle informazioni, uscirebbero prima. Il laboratorio ricostruisce questo protocollo.

Lo streaming non accelera il dato lento: evita che faccia aspettare gli altri. E i confini vanno scelti in base a ciò che ha senso veder comparire insieme. Uno per ogni riga produce una pagina che si muove di continuo.

Nella demo confronta le quattro strategie, aumentando il ritardo dei dati. È un modello didattico, non una misura.

<div data-demo="cascata"></div>

### Hydration selettiva

I confini valgono anche nel browser. React può idratare la drum machine mentre i preset sono ancora in viaggio, e dà precedenza al tratto su cui l'utente agisce. Il conflitto del modulo 11, tutto o niente, si restringe: una discordanza dentro un confine fa ricreare quel confine.

C'è un effetto da mettere in conto. Quando il primo blocco è partito, lo stato HTTP e le intestazioni sono già stati inviati. Un errore scoperto dopo non può più diventare un 500. React lascia il segnaposto e riprova nel browser.

## Il confine è una frontiera di sicurezza

Il codice dei componenti server non esce, e questo dà una falsa tranquillità: escono i dati. Tutto ciò che finisce nelle props di un componente client è nel payload, leggibile da chiunque apra il sorgente, mostrato o no.

```jsx title="esempio"
const utente = await db.utente(id);
return <Profilo utente={utente} />;
```

Se `Profilo` è un componente client e mostra solo il nome, nella pagina ci sono comunque email, ruolo e hash della password. La correzione è passare i campi necessari, `<Profilo nome={utente.nome} />`. Per renderla un'abitudine si concentra l'accesso ai dati in un modulo che controlla i permessi e restituisce oggetti già ridotti. In quel modulo si importa `server-only`, che trasforma in errore di build un'importazione accidentale dal lato client.

Le Server Function vanno in direzione opposta e richiedono più attenzione. Sono punti di ingresso HTTP: chiunque può chiamarli con argomenti arbitrari, senza passare dall'interfaccia. Ogni funzione deve verificare da sé chi chiama, che cosa può fare e la forma degli argomenti. Un controllo nella pagina che la contiene non la protegge.

Infine c'è il protocollo stesso. Il server interpreta dati in arrivo dalla rete, ed è un'operazione delicata. Il 3 dicembre 2025 è stata pubblicata CVE-2025-55182, gravità massima (10 su 10): una richiesta costruita ad arte permetteva di eseguire codice sul server senza autenticazione. Colpiva React 19.0, 19.1 e 19.2 nei pacchetti `react-server-dom-*`, e quindi Next.js 15 e 16 con App Router, anche in applicazioni che non definivano Server Function. Nei giorni e nei mesi seguenti sono emersi altri difetti, fra cui blocchi del server che riguardavano anche la 14.

Le indicazioni ufficiali erano nette: aggiornare subito, senza contare su soluzioni alternative. Chi adotta RSC accetta un impegno di manutenzione. Bisogna sapere quale versione è in produzione, seguire gli avvisi, poter pubblicare una correzione in giornata. Un sito esportato in file statici non ha questa superficie, perché nessun server interpreta richieste RSC.

La tappa è bloccata su Next.js 14.2.35. La versione 14 stabile non era esposta all'esecuzione di codice, e la 14.2.35 contiene la correzione per i blocchi del dicembre 2025. Da allora però la 14 non è più mantenuta: gli avvisi successivi hanno corretto solo la 15 e la 16. Va usata in locale, per studio.

## Che cosa correggere nella tappa originale

- `next.config.js`, righe 4-5, e i commenti di `page.jsx`: in produzione non ci sono né rendering dinamico né streaming. La pagina non usa nulla che dipenda dalla richiesta, quindi `next build` la genera statica (`○`). Le attese di 50 e 100 ms avvengono una volta, durante la build. Con `npm start` la risposta è una sola, con `x-nextjs-cache: HIT` e i preset già dentro. Lo streaming si vede con `npm run dev`, oppure aggiungendo a `page.jsx` la riga `export const dynamic = 'force-dynamic';`.
- `BuildInfo.jsx`: per lo stesso motivo il `timestamp` è l'ora della build, non della richiesta.
- `PresetsPanel.jsx`, righe 8-13: il commento attribuisce il click a una prop `onSelectPreset`, che non esiste. Il codice usa `PresetButton` e un evento su `window`.
- `page.jsx`, righe 11-12: l'output dei componenti server è il payload, ma al primo caricamento arriva anche l'HTML, e con esso il payload che ripete il contenuto. Il commento lascia intendere che il payload lo sostituisca.
- Riepilogo: i ~60 KB dichiarati sono 90,1 kB compressi, 309,4 kB grezzi. Il documento del corso ipotizza una riduzione "dell'ordine del 50-70%" per applicazioni con molta logica sul server: è una stima senza misura, e questa applicazione, quasi tutta interattiva, non la mostra.
- `next.config.js` usa sintassi ES in un progetto senza `"type": "module"`, come nella tappa 7. Il nome portabile è `next.config.mjs`.

## Esperimento guidato

Lavora su una copia della tappa 8, con `$env:NEXT_TELEMETRY_DISABLED=1`.

1. Esegui `npm ci`, `npm run build` e guarda il simbolo accanto a `/`. È `○`. Avvia `npm start` e ricarica: nessun "Caricamento", e il timestamp non cambia.
2. Porta l'attesa dei preset da 100 a 3000 ms e ricostruisci. La build si allunga, la pagina servita no. Hai spostato il costo.
3. Aggiungi `export const dynamic = 'force-dynamic';` a `page.jsx`, ricostruisci e riavvia. Ora il simbolo è `ƒ`. Ricarica: il guscio appare subito, i preset dopo tre secondi.
4. Durante quei tre secondi accendi un passo e premi play. La drum machine risponde già: è la hydration selettiva. In una prova automatica il pulsante play funzionava dopo 0,2 secondi, con il segnaposto dei preset ancora visibile fino a 3,2.
5. Osserva i blocchi con `curl.exe -N http://localhost:3000/`. L'opzione `-N` toglie il buffer. Trova `B:1`, `S:1` e `$RC`.
6. Togli il `<Suspense>` attorno a `PresetsLoader`, lasciando l'attesa. Il guscio non può più uscire senza i preset: la pagina intera aspetta. Rimettilo.
7. In `fetchPresets` aggiungi a ogni preset un campo `note: 'interno, non pubblicare'`, e passa a `PresetButton` anche `{...p}`. A schermo non cambia niente. Cerca la nota nel sorgente della pagina. Poi togli lo spread e verifica che sparisca.
8. Passa a `DrumMachineClient` una prop `onX={() => 1}`. L'errore, `Event handlers cannot be passed to Client Component props`, compare già durante la build: la pagina statica viene resa in quel momento.

## Errori frequenti

- Mettere `'use client'` in `page.jsx` per far tacere un errore. Tutto ciò che importa passa nel pacchetto. La direttiva va sulla foglia che ne ha bisogno.
- Credere che un componente client non giri sul server. Un accesso a `window` nel corpo fallisce anche lì.
- Attendere i dati in cima alla pagina con `await`, fuori da ogni confine. Il guscio non può partire.
- Attendere in sequenza richieste indipendenti. Vanno avviate insieme, con `Promise.all` o in componenti fratelli.
- Mettere `<Suspense>` dentro il componente che attende. Il confine deve stare sopra di lui.
- Aspettarsi che `<Suspense>` renda dinamica una rotta. Descrive un'attesa, non decide quando avviene. Con i Cache Components di Next.js 16 un dato asincrono non conservato, dentro `<Suspense>`, arriva invece alla richiesta senza `force-dynamic`, e il resto della pagina è generato prima.
- Dimenticare un proxy che accumula la risposta. Lo streaming funziona in locale e sparisce in produzione.

- Cercare nel pannello Network del browser le richieste fatte dai componenti server. Partono dal server, quindi lì non compaiono. In sviluppo Next.js le scrive nel terminale; con `logging: { fetches: { fullUrl: true } }` nella configurazione mostra l'indirizzo completo. Una lettura diretta dal database non passa da `fetch` e va registrata a parte.

## Laboratorio

In `laboratori/13-uscita-a-blocchi/` l'esercizio A costruisce il protocollo. `trasmetti` è un generatore asincrono che emette il guscio e poi i contenuti nell'ordine in cui si risolvono, anche annidati; `applica` è il lato del browser. Un confine fallito non deve fermare gli altri. L'esercizio B, `nonSerializzabili`, riceve delle props e restituisce i percorsi dei valori che non possono attraversare il confine.

Per `trasmetti` fai in modo che ogni promessa, quando si risolve, metta il proprio esito in una coda, insieme all'identificatore del confine; il generatore consuma la coda e aspetta quando è vuota. Ripetere `Promise.race` sembra più semplice ma ha un difetto: se chi legge è lento e due promesse si sono già risolte, vince la prima dell'elenco e non la prima arrivata.

```powershell
node --test laboratori/13-uscita-a-blocchi/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/13-uscita-a-blocchi/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

## Domande di verifica

1. `DrumMachineClient` è un componente client e contiene `PresetsPanel`. Perché `PresetsPanel` resta sul server?

<details><summary>Risposta</summary>

Perché non lo importa. Lo importa `page.jsx`, un modulo server, che ne esegue il codice e passa il risultato come `children`. Il confine segue le importazioni, non l'annidamento.

</details>

2. La pagina usa `<Suspense>` e componenti asincroni, eppure in produzione arriva in un solo blocco. Perché?

<details><summary>Risposta</summary>

La rotta è statica. Le attese si sono concluse durante la build e il risultato completo è nella cache. Per avere streaming alla richiesta serve qualcosa che la renda dinamica.

</details>

3. Un componente server mostra il prezzo e passa l'intero record del prodotto a un bottone client, che usa solo l'id. Che cosa non va?

<details><summary>Risposta</summary>

L'intero record è nel payload, quindi pubblico: costo d'acquisto e note interne compresi. Inoltre pesa. Va passato solo l'id.

</details>

4. Perché i contenuti in streaming arrivano in fondo al documento e poi vengono spostati?

<details><summary>Risposta</summary>

La risposta HTTP è una sequenza a cui si può solo aggiungere. Il server ha già spedito il punto in cui il contenuto dovrebbe stare. Lo accoda in un elemento nascosto e uno script lo mette al posto del segnaposto con lo stesso identificatore.

</details>

5. Un'azione server è chiamata solo da una pagina riservata agli amministratori. Serve un controllo anche nell'azione?

<details><summary>Risposta</summary>

Sì. L'azione è raggiungibile con una richiesta diretta, senza passare dalla pagina. Il controllo della pagina decide che cosa si vede, quello nell'azione che cosa si può fare.

</details>

## Limite e passo successivo

La parte III ha seguito una domanda, dove e quando eseguire il render, fino al singolo componente. Ogni risposta ha aggiunto infrastruttura: un server, una cache, un protocollo da tenere aggiornato. La drum machine non ha contenuti da indicizzare né dati lenti, e ha bisogno di un orologio preciso. Per lei un'applicazione resa nel browser è la scelta proporzionata.

Il [modulo 14](14-typescript-dominio-reducer.md) torna quindi al client e affronta ciò che le tappe 5-8 hanno lasciato aperto: stati impossibili, effetti dentro gli aggiornatori, logica legata ai componenti. Si comincia dal dominio, scritto senza React.

[^rsc]: React Server Components, componenti eseguiti solo sul server, il cui risultato viene trasmesso in forma serializzata.

C'è anche una strada che non confronta affatto le descrizioni: i segnali, nel ponte D e nel [modulo 26](26-segnali-compilatori.md).

## Fonti

- [React: Server Components](https://react.dev/reference/rsc/server-components)
- [React: 'use client'](https://react.dev/reference/rsc/use-client)
- [React: Suspense](https://react.dev/reference/react/Suspense)
- [React: renderToPipeableStream](https://react.dev/reference/react-dom/server/renderToPipeableStream)
- [React: Critical Security Vulnerability in React Server Components](https://react.dev/blog/2025/12/03/critical-security-vulnerability-in-react-server-components)
- [Next.js: Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Next.js: logging](https://nextjs.org/docs/app/api-reference/config/next-config-js/logging)
- [Astro: Islands architecture](https://docs.astro.build/en/concepts/islands/)
- [Next.js: Caching con Cache Components](https://nextjs.org/docs/app/getting-started/caching)
- [Next.js: Data Security](https://nextjs.org/docs/app/guides/data-security)
- [Next.js: Security Advisory CVE-2025-66478](https://nextjs.org/blog/CVE-2025-66478)
- [Next.js: Security Update, December 11, 2025](https://nextjs.org/blog/security-update-2025-12-11)
- [Next.js: Support Policy](https://nextjs.org/support-policy)
