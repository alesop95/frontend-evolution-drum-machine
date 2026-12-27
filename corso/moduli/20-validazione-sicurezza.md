---
titolo: Validazione e sicurezza
parte: V Dal client al sistema
tappa: 10
durata: 150
prerequisiti: [1, 11, 13, 14, 16, 19]
covers-paths:
  - step10_fullstack/condiviso/schema.ts
  - step10_fullstack/server/api.ts
  - step10_fullstack/server/server.ts
  - step10_fullstack/server/statici.ts
  - step10_fullstack/server/archivio.ts
---

# 20. Validazione e sicurezza

Che cosa sa davvero un programma di un dato che arriva da fuori? Fino alla tappa 9 la drum machine leggeva quasi soltanto ciò che aveva scritto lei stessa. Con la tappa 10 riceve richieste da una rete, le salva in un database e le mostra ad altri. Il modulo costruisce il controllo sul confine e poi segue il dato nei luoghi in cui può fare danno: la pagina, la sessione, la query, la memoria del server, le dipendenze.

## Che cosa saprai fare

- Distinguere un tipo dichiarato da un valore controllato, e trovare i punti in cui un programma li confonde.
- Derivare tipo e controllo da un solo schema e restituire errori che un'interfaccia può mostrare accanto al campo giusto.
- Dire da quali iniezioni React protegge e in quali punti la protezione finisce.
- Leggere una Content Security Policy e un cookie di sessione riga per riga.
- Verificare se una vulnerabilità pubblicata riguarda il tuo progetto e portarla a chiusura.

## Il problema

Il modulo 14 ha modellato il brano con tipi precisi: un passo vale 0, 1 o 2, le voci sono un insieme chiuso, ogni traccia ha un volume. Poi il client riceve una risposta e scrive qualcosa di simile a questo:

```ts title="esempio"
const ritmo = (await risposta.json()) as Ritmo;
ritmo.brano.tracce.map((t) => t.passi.length);
```

Il compilatore è soddisfatto, e non ha verificato nulla. `as` è un'*asserzione di tipo*: comunica una convinzione di chi scrive, e durante la compilazione sparisce insieme alle altre annotazioni. Se il corpo ricevuto è `{"errore":"manutenzione"}`, il programma fallisce una riga dopo, con un `TypeError` che parla di `tracce` e non della risposta sbagliata. Se è quasi giusto, per esempio con un volume di 40, non fallisce affatto e il valore arriva all'altoparlante. Il tipo onesto di un dato esterno è `unknown`.

Dalle versioni 22.18 e 23.6 Node esegue direttamente i file `.ts`, come fa la tappa 10, sostituendo le annotazioni con spazi bianchi: non legge `tsconfig.json` e non controlla i tipi. Un server con errori di tipo parte lo stesso, e il controllo si fa a parte, con `tsc --noEmit`.

## Uno schema, due usi

Uno *schema* è un valore JavaScript che descrive la forma di un dato e sa confrontarla con un valore reale. Esiste a runtime, quindi può rispondere no. La tappa 10 usa Zod, con gli schemi in una cartella comune a client e server:

```ts title="step10_fullstack/condiviso/schema.ts"
const schemaTraccia = z.strictObject({
  voce: z.enum(VOCI),
  passi: z.array(z.literal([0, 1, 2])).length(PASSI).readonly(),
  volume: z.number().min(0).max(1),
  muta: z.boolean(),
});
```

Da uno schema si ricava il tipo, con `z.infer`. Il contrario non vale: a runtime il tipo non c'è più e non può generare un controllo.

```ts title="step10_fullstack/condiviso/schema.ts"
export type NuovoRitmo = z.infer<typeof schemaNuovoRitmo>;
export type VoceElenco = z.infer<typeof schemaVoceElenco>;
export type Ritmo = z.infer<typeof schemaRitmo>;
```

Il brano però aveva già un tipo, scritto a mano nel dominio dalla tappa 9, e ricavarlo dallo schema avrebbe legato il dominio a una libreria. Il file usa allora `satisfies z.ZodType<Brano>`: il compilatore verifica che lo schema produca valori assegnabili a `Brano`. Il vincolo vale in una direzione: se `Brano` acquista un campo che lo schema non ha, la build si ferma; se è lo schema a chiederne uno in più, nessuno se ne accorge. In ogni caso lo schema dice più del tipo, perché `number` non racconta che il volume sta fra 0 e 1.

`parse` lancia un'eccezione se il dato non è conforme, `safeParse` restituisce un esito da esaminare, ed è la forma adatta al confine di un server, dove il dato sbagliato è un caso ordinario. In entrambi i casi si usa il valore restituito e non quello di partenza: lo schema del nome contiene `trim()`, quindi i due possono differire.

Restano i campi non previsti: `z.object` li elimina in silenzio, `z.strictObject` li rifiuta. Il corpo di una scrittura usa la forma stretta: se un client invia `versione` insieme al nome, si aspetta che serva a qualcosa, e un rifiuto glielo dice subito. L'involucro delle risposte usa la forma tollerante, così il server può aggiungervi un campo senza rompere le schede già aperte. Un avviso per chi copia esempi: in Zod 4 `z.string().email()` funziona ancora ma è deprecato, e la forma attuale è `z.email()`.

## Errori che un'interfaccia può mostrare

Un controllo che risponde soltanto "dati non validi" costringe l'utente a indovinare. Ogni problema trovato da Zod porta un `path`, l'elenco delle chiavi attraversate per arrivare al valore sbagliato. Il server lo riduce a un testo e lo restituisce con il messaggio:

```ts title="step10_fullstack/condiviso/schema.ts"
export const problemiDi = (errore: z.ZodError): Errore['problemi'] =>
  errore.issues.map((p) => ({ percorso: p.path.join('.'), messaggio: p.message }));
```

Con quel percorso il modulo può segnalare il campo giusto e collegarvi il messaggio con `aria-describedby`. Una prova sul server vero, inviando `{"nome":""}`, produce uno stato 422 con due problemi: `nome` riceve il messaggio italiano scritto nello schema, `brano` il testo predefinito della libreria, `Invalid input: expected object, received undefined`. Ogni errore raggiungibile dall'interfaccia deve avere un messaggio proprio.

Gli errori previsti sono istanze di `ErroreHttp` e portano con sé la risposta. Tutti gli altri, tranne l'interruzione da parte del client, sono difetti: il dettaglio va nel registro del server e il client riceve un 500 senza spiegazioni.

```ts title="step10_fullstack/server/api.ts"
      // Il dettaglio va nel registro, non al client: può contenere percorsi, SQL o dati.
      registra(errore);
      if (res.headersSent) res.destroy();
      else rispondi(res, 500, { titolo: 'Errore interno', problemi: [] });
```

Il controllo nel browser, prima dell'invio, serve a rispondere in fretta. Non è una difesa, perché chi vuole aggirarlo invia la richiesta senza passare dalla pagina. Lo stesso vale per le Server Action di Next.js: le funzioni marcate `"use server"` si possono richiamare con qualsiasi argomento, e la documentazione chiede di verificare dentro ognuna sia gli argomenti sia l'autorizzazione dell'utente.

## Quando un testo diventa codice

L'*XSS*[^xss], incontrato nel modulo 11, avviene quando un testo fornito da qualcuno viene interpretato dal browser come markup o come script nella pagina di un altro. Validare aiuta poco: un ritmo può chiamarsi legittimamente `Kick & <Snare>`. Il testo diventa pericoloso nel punto in cui viene scritto senza essere tradotto per quel contesto. Il rimedio è la *fuga dei caratteri* al momento della scrittura.

React la applica da solo nei casi comuni: un valore fra parentesi graffe diventa un nodo di testo, un attributo diventa il valore di quell'attributo. Dalla versione 19 un indirizzo `javascript:` in `href` o `src` produce un errore. La copertura finisce in alcuni punti riconoscibili, da cercare per primi in una revisione:

- `dangerouslySetInnerHTML`, che inserisce il testo come HTML e richiede un contenuto fidato o ripulito da una libreria dedicata.
- Il codice che esce da React, come `innerHTML` su un nodo ottenuto da un riferimento, o una libreria esterna che costruisce HTML.
- Gli indirizzi scelti dall'utente. Un `https:` non esegue codice nella pagina ma può portare altrove, e per i protocolli conviene un elenco di quelli ammessi.
- I dati scritti dentro un elemento `<script>` durante il rendering sul server.

L'ultimo punto si vede nella tappa 6:

```js title="step6_react_ssr/step6_react_ssr/server/dev-server.js"
          `<script>window.__SSR_STATE__ = ${JSON.stringify(ssrState)}</script>`
```

Come spiega il modulo 11, la sequenza `</script>` dentro una stringa chiude l'elemento. Nella tappa 6 lo stato lo costruisce il server e il difetto dorme; si sveglierebbe il giorno in cui lo stato contenesse il nome di un ritmo salvato da un utente. Il quarto esercizio del laboratorio scrive la versione sicura.

La *Content Security Policy*[^csp] aggiunge un secondo livello: un'intestazione con cui il server dice al browser da dove possono venire le risorse della pagina.

```ts title="step10_fullstack/server/server.ts"
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
```

`script-src 'self'` ammette solo file serviti dalla stessa origine, e quindi esclude gli script scritti nella pagina, i gestori come `onclick="..."` e gli indirizzi `javascript:`. `base-uri 'none'` impedisce a un elemento `<base>` iniettato di spostare i percorsi relativi, `form-action` limita la destinazione dei moduli, `frame-ancestors` vieta di incorporare la pagina in un'altra. Aggiungere `'unsafe-inline'` agli script per far tacere un errore toglie quasi tutto il valore della politica: se uno script in linea è necessario si usa un *nonce*, un valore casuale diverso a ogni risposta, oppure l'impronta del suo contenuto. Su un sito esistente si comincia con `Content-Security-Policy-Report-Only`, che segnala le violazioni senza bloccare.

## Chi sta chiedendo, e da quale pagina

La tappa 10 non ha utenti: chi raggiunge il server può scrivere. È accettabile perché l'indirizzo predefinito è `127.0.0.1`, e diventa un problema quando lo si espone. Con gli utenti servirà una sessione, e la prima domanda sarà dove tenerla.

Molti esempi, compreso uno degli appunti di partenza, salvano il token in `localStorage` e lo aggiungono a mano a ogni richiesta. Funziona, ma ogni script della pagina può leggere quel deposito, compresi quelli di una dipendenza compromessa, e per questo OWASP[^owasp] sconsiglia di tenervi identificativi di sessione. L'alternativa è un cookie che il codice della pagina non può leggere:

```http title="esempio"
Set-Cookie: __Host-sessione=VALORE; Path=/; Secure; HttpOnly; SameSite=Lax
```

`HttpOnly` lo nasconde a JavaScript, `Secure` lo limita a HTTPS, il prefisso `__Host-` obbliga il browser a legarlo a quel solo host. `HttpOnly` non annulla un XSS: uno script ostile può ancora inviare richieste dalla pagina, e il cookie parte con esse. Impedisce però che la sessione venga copiata e usata altrove.

Il cookie ha un costo. Il browser lo allega da solo, anche se la richiesta nasce da una pagina di un altro sito: è la *CSRF*[^csrf], in cui l'utente autenticato compie un'azione che non ha chiesto. Un token in un'intestazione non ha questo problema, perché nessuno lo aggiunge al posto del codice.

`SameSite=Strict` non invia mai il cookie da un altro sito; `Lax` lo invia soltanto per le navigazioni principali con metodi sicuri come GET, e quindi una GET non deve modificare niente. `SameSite` ragiona per *sito*, non per origine: un sottodominio compromesso resta dentro il confine. Il valore applicato in sua assenza cambia da un browser all'altro, e per questo si dichiara. MDN lo considera una difesa aggiuntiva, da affiancare a un controllo del server.

Quel controllo nella tappa 10 c'è già:

```ts title="step10_fullstack/server/api.ts"
function controllaOrigine(req: IncomingMessage): void {
  const origine = req.headers.origin;
  if (origine === undefined) return;
  if (!URL.canParse(origine) || new URL(origine).host !== req.headers.host) {
    throw new ErroreHttp(403, 'Origine non ammessa');
  }
}
```

A questo si aggiunge l'obbligo di `Content-Type: application/json`. Un modulo HTML non può produrre quel tipo, e uno script di un'altra origine deve prima ottenere il permesso con il preflight CORS[^cors] del modulo 19, che questo server non concede. Attivare CORS per ogni origine, come fanno alcuni esempi degli appunti, non aggiunge protezione e non autentica nessuno.

Il confronto con `Host` ha due limiti. Dietro un proxy funziona soltanto se il proxy inoltra l'host originale. Inoltre tratta come buona qualsiasi coppia uguale, anche quando il nome non è uno dei tuoi. È la strada del *DNS rebinding*: apri una pagina di un dominio ostile, che subito dopo viene fatto puntare a `127.0.0.1`. Per il browser l'origine non è cambiata, quindi quella pagina legge e scrive sul server che credevi raggiungibile solo da te. Ascoltare sulla macchina locale non basta.

L'intestazione `Host` porta però ancora il nome ostile. La tappa 10 serve solo i nomi elencati nella variabile `NOMI`, e a tutti gli altri risponde 421, anche in lettura:

```ts title="step10_fullstack/server/server.ts"
    const nome = req.headers.host?.replace(/:\d+$/, '').toLowerCase();
    if (nome === undefined || !nomi.includes(nome)) {
```

## Query, dimensioni e segreti nel bundle

L'*iniezione SQL* è lo stesso errore dell'XSS con un altro interprete: un dato concatenato al testo di un comando può cambiarne la struttura.

```ts title="step10_fullstack/server/archivio.ts"
    // Il segnaposto separa il comando dai dati: un id con apici resta un testo e non diventa SQL.
    const riga = this.#db.prepare('SELECT * FROM ritmi WHERE id = ?').get(id);
```

Il motore prepara il comando prima di ricevere il valore, che non può più diventare sintassi. Un segnaposto sostituisce un valore, mai il nome di una tabella o la direzione di un ordinamento: per quelli si sceglie da un elenco chiuso scritto nel codice. Un appunto afferma che un ORM[^orm] protegge dall'iniezione: vale per le query che compone lui con parametri, non quando gli si passa SQL costruito per concatenazione.

Anche un dato innocuo può fare danno se è troppo grande. Il server conta i byte del corpo mentre arrivano e oltre 64 KB rifiuta con uno stato 413. L'elenco restituito si ferma ai 200 ritmi più recenti, e la pagina lo dice quando il tetto è raggiunto, perché un limite taciuto sembrerebbe una perdita di dati. I tempi massimi per intestazioni e richiesta impediscono a chi trasmette lentissimamente di occupare una connessione all'infinito. Mancano un limite al numero di richieste e uno alla crescita del database: chi può scrivere può riempire il disco un ritmo alla volta.

`statici.ts` applica lo stesso rigore ai file: prima risolve il percorso richiesto, poi controlla che il risultato sia ancora dentro la cartella pubblica. Cercare la sequenza `..` nel testo ricevuto sarebbe più fragile, perché lo stesso percorso si può scrivere in molti modi.

Infine, ciò che entra nel bundle è pubblico, comprese le variabili con prefisso `VITE_` o `NEXT_PUBLIC_`. Una chiave privata resta sul server, che esegue la chiamata al posto del client. Il modulo 21 lo verifica cercando il valore dentro il file prodotto.

## Le dipendenze sono codice tuo

Il 3 dicembre 2025 il gruppo di React ha pubblicato la CVE-2025-55182[^cve], punteggio CVSS[^cvss] 10.0: una richiesta costruita apposta poteva eseguire codice sul server senza autenticazione. Il difetto stava nei pacchetti `react-server-dom-webpack`, `-parcel` e `-turbopack`. Riguardava anche applicazioni che non definivano alcuna Server Function, purché supportassero i React Server Components del modulo 13. Le applicazioni soltanto client non erano coinvolte.

La tabella riporta solo gli avvisi che servono al ragionamento, con le versioni delle pagine ufficiali elencate nelle fonti, consultate il 24 dicembre 2026.

| Avviso | Effetto | Corretto in React (`react-server-dom-*`) | Corretto in Next.js |
|---|---|---|---|
| CVE-2025-55182, dicembre 2025 | esecuzione di codice, CVSS 10.0 | 19.0.1, 19.1.2, 19.2.1 | 15.0.5, 15.1.9, 15.2.6, 15.3.6, 15.4.8, 15.5.7, 16.0.7 |
| CVE-2026-23864, gennaio 2026 | blocco del servizio, CVSS 7.5 | 19.0.4, 19.1.5, 19.2.4 | fra le altre 15.5.10, 16.0.11, 16.1.5 |
| CVE-2025-59471, gennaio 2026 | memoria esaurita dall'ottimizzatore di immagini, CVSS 5.9 | non riguarda React | 15.5.10, 16.1.5 |
| CVE-2026-126187, ottobre 2026 | esecuzione di codice, CVSS 9.5 (scala v4) | 19.0.9, 19.1.10, 19.2.9, 19.3.1 | 15.5.28, 16.4.1 |

Gli appunti raccolti a suo tempo oggi ingannano: le versioni che indicano come sicure per il primo avviso sono vulnerabili ai successivi. Il riferimento autorevole è l'avviso, non la copia. CVE-2025-66478, usata negli appunti come nome del problema in Next.js, è stata respinta dal registro come duplicato di CVE-2025-55182, quindi conviene cercare con il secondo codice. Per il blocco del servizio l'avviso comprende i rami 13 e 14 fra quelli colpiti senza elencarvi una versione corretta: la via d'uscita è salire di ramo.

Quest'ultimo punto tocca il corso. Le tappe 7 e 8 dichiarano `"next": "^14.2.5"`, e nessun aggiornamento permesso da quell'intervallo raggiunge una versione corretta fra quelle elencate per la CVE-2026-23864. Vanno bene da eseguire sulla propria macchina, non come base da pubblicare. La tappa 10 non contiene alcun pacchetto `react-server-dom-*` nel lockfile, e quella famiglia di avvisi non la riguarda.

Davanti a un avviso il lavoro ha un ordine:

1. Stabilisci se il pacchetto è installato e in quale versione, guardando il lockfile. `package.json` contiene solo un intervallo.
2. Leggi la condizione. L'avviso di ottobre 2026, per esempio, riguarda funzioni `use cache` che restituiscono più array tipizzati; Next.js raccomanda di aggiornare anche a chi non ne ha.
3. Aggiorna, ricostruisci e ripubblica: il codice vulnerabile può essere già stato copiato dentro l'artefatto.
4. Se il server era esposto mentre era vulnerabile a un'esecuzione di codice, sostituisci i segreti. Next.js lo ha raccomandato esplicitamente nel dicembre 2025.

Un filtro davanti all'applicazione fa guadagnare tempo e non sostituisce l'aggiornamento. Contano poi i limiti preparati prima, che non impediscono un'intrusione ma ne riducono la portata: un processo senza privilegi di amministratore, un utente del database che può toccare solo le proprie tabelle, un filesystem in sola lettura dove è possibile.

## Esperimento guidato

Lavora nella tappa 10 con due terminali. Serve la build, perché il server consegna `dist`:

```powershell title="esempio"
cd step10_fullstack
npm run build
npm run avvia
```

1. Nel secondo terminale guarda le intestazioni con `curl.exe -I http://127.0.0.1:3009/`. Trovi la politica riportata sopra. Il nome completo `curl.exe` serve in Windows PowerShell 5.1, dove `curl` è un alias di un altro comando.

2. Invia un corpo incompleto. Passare da un file evita i problemi di virgolette della shell:

```powershell title="esempio"
'{"nome":"","extra":1}' | Set-Content -Encoding ascii $env:TEMP\corpo.json
curl.exe -i -H "Content-Type: application/json" --data-binary "@$env:TEMP\corpo.json" http://127.0.0.1:3009/api/ritmi
```

La risposta è un 422 che elenca i problemi con il loro percorso. Il campo `extra` ha il percorso vuoto: Zod attribuisce il problema all'oggetto che lo contiene e ne scrive il nome nel messaggio, mentre il validatore del laboratorio indica il campo stesso.

3. Ripeti aggiungendo `-H "Origin: https://altro.example"`. Lo stato diventa 403 e l'elenco dei problemi è vuoto: l'origine viene controllata prima di leggere e validare il corpo.

4. Ripeti senza le due intestazioni. `curl` dichiara un modulo HTML e riceve 415. È il tipo di richiesta che una pagina estranea potrebbe inviare senza chiedere permessi.

5. Apri la pagina nel browser e scrivi nella console `document.body.insertAdjacentHTML('beforeend', '<button onclick="console.log(1)">prova</button>')`. Il pulsante compare, ma il clic non esegue nulla e la console riporta una violazione della politica. L'HTML è entrato, il codice che conteneva no.

6. Salva un ritmo chiamato `<b>Kick</b> & Snare`. Nell'elenco leggi i caratteri che hai scritto: ispezionando il nodo trovi testo, non un elemento `b`.

7. Esegui `npm audit` e poi `npm ls react`. Il primo comando richiede la rete e confronta il lockfile con gli avvisi noti. Un esito pulito dice che non ci sono avvisi pubblicati per quelle versioni, non che il codice sia privo di difetti.

## Errori frequenti

Ripulire i dati in ingresso invece di tradurli in uscita. Sostituire `<` con `&lt;` prima di salvare rovina il nome per l'esportazione, la ricerca e l'interfaccia, che lo tradurrà una seconda volta e mostrerà `&lt;`.

Ripetere nel messaggio d'errore il valore ricevuto. Se era una password scritta nel campo sbagliato, adesso si trova nei registri.

Interrompere la lettura di un corpo troppo grande e credere che il client riceva la spiegazione. Uscire da un `for await` sul corpo distrugge la richiesta insieme alla connessione: nella prima stesura della tappa 10 un corpo di 65 KB riceveva ancora il 413, uno di 5 MB soltanto `ECONNRESET`. Il codice attuale evita la distruzione con `req.iterator({ destroyOnReturn: false })`, risponde e poi con `req.resume()` legge e butta il resto, entro il limite di `requestTimeout`: chiudere mentre il client sta ancora inviando gli farebbe perdere la risposta. Con 5 e 40 MB il 413 ora arriva. Un limite va provato molto oltre la soglia, non solo un byte sopra.

Provare un controllo soltanto con dati validi. Una validazione mai vista fallire può essere scollegata senza che nessuna prova diventi rossa.

Eseguire `npm audit fix --force` senza leggere. L'opzione ammette salti di versione maggiore: può risolvere l'avviso e rompere il programma nello stesso commit.

## Laboratorio

La cartella è `laboratori/20-validatore-e-contesti/`. Nei primi tre esercizi costruisci un piccolo validatore: funzioni che ricevono un dato e restituiscono un esito, combinabili in elenchi e oggetti. Il passaggio istruttivo è il percorso degli errori: lo schema del volume non sa di trovarsi nella terza traccia, ed è ogni contenitore ad aggiungere la propria chiave ai problemi che riceve dall'interno. Nel quarto scrivi tre fughe per tre contesti: HTML, indirizzo di un collegamento, dato dentro uno `<script>`.

Da `corso/`:

```powershell title="esempio"
node --test laboratori/20-validatore-e-contesti/prova.test.mjs
```

Per eseguire la soluzione di riferimento:

```powershell title="esempio"
$env:SOLUZIONE=1; node --test laboratori/20-validatore-e-contesti/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Un indizio per l'oggetto: `'toString' in {}` vale `true`. Un secondo, per il collegamento: il parser degli URL elimina spazi iniziali e a capo prima di riconoscere il protocollo, quindi un confronto con `startsWith` guarda un testo diverso da quello che verrà usato. In un progetto, al posto di questo validatore, si usa una libreria mantenuta.

## Domande di verifica

1. Il server valida già tutto. A che cosa serve validare anche la risposta nel client?

<details><summary>Risposta</summary>

A riconoscere una risposta che non viene dal codice che ti aspetti: una pagina d'errore di un proxy, una versione del server più recente della scheda aperta, un dato scritto da una versione precedente. L'errore emerge sul confine e può diventare un messaggio, invece di un `TypeError` durante il rendering.

</details>

2. Un collega propone di passare dal cookie `HttpOnly` a `localStorage` per eliminare il rischio di CSRF. Che cosa rispondi?

<details><summary>Risposta</summary>

Che il rischio di CSRF sparirebbe davvero, perché il browser non allegherebbe più nulla da solo, ma ogni script della pagina potrebbe leggere e portare via la sessione. La CSRF si limita con `SameSite`, controllo dell'origine e nessuna modifica via GET. Contro la lettura da `localStorage` non esiste un'impostazione equivalente.

</details>

3. La politica della tappa 10 blocca gli script in linea. Si può allora usare `dangerouslySetInnerHTML` con testo degli utenti?

<details><summary>Risposta</summary>

No. Il markup iniettato potrebbe ancora coprire l'interfaccia con contenuti falsi, inserire collegamenti ingannevoli o confondere il codice che cerca elementi per `id`. La politica è un secondo livello che limita il danno quando il primo fallisce, e il primo resta la fuga o la ripulitura del testo.

</details>

4. Perché non basta leggere `Content-Length` per limitare la dimensione del corpo?

<details><summary>Risposta</summary>

L'intestazione può mancare, per esempio con una trasmissione a blocchi. Contare ciò che arriva copre anche quel caso. Leggerla resta utile come scorciatoia, per rifiutare subito un corpo che si dichiara già troppo grande.

</details>

## Limite e passo successivo

Il modulo ha dato per scontato l'ambiente: che il server parta con la configurazione giusta, che HTTPS esista, che la versione corretta di una dipendenza raggiunga davvero la macchina che risponde. Mancano anche autenticazione, autorizzazione e limite alla frequenza delle richieste, che la tappa 10 non realizza.

Il [modulo 21](21-dal-commit-alla-produzione.md) segue il codice nel tratto successivo, dal commit al processo in esecuzione.

## Fonti

- [Zod, Defining schemas](https://zod.dev/api)
- [Zod 4, Migration guide](https://zod.dev/v4/changelog)
- [Node.js, Modules: TypeScript](https://nodejs.org/api/typescript.html)
- [Node.js, SQLite](https://nodejs.org/api/sqlite.html)
- [React, Common components: dangerouslySetInnerHTML](https://react.dev/reference/react-dom/components/common)
- [React 19 Upgrade Guide](https://react.dev/blog/2024/04/25/react-19-upgrade-guide)
- [Next.js, How to Think About Security in Next.js](https://nextjs.org/blog/security-nextjs-server-components-actions)
- [MDN, Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)
- [MDN, Cross-site request forgery](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/CSRF)
- [MDN, Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie)
- [OWASP, HTML5 Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html)
- [React, avviso del 3 dicembre 2025](https://react.dev/blog/2025/12/03/critical-security-vulnerability-in-react-server-components)
- [React, avvisi dell'11 dicembre 2025, aggiornati il 26 gennaio 2026](https://react.dev/blog/2025/12/11/denial-of-service-and-source-code-exposure-in-react-server-components)
- [Next.js, avviso CVE-2025-66478](https://nextjs.org/blog/CVE-2025-66478)
- [CVE, scheda respinta CVE-2025-66478](https://www.cve.org/CVERecord?id=CVE-2025-66478)
- [Next.js, GHSA-h25m-26qc-wcjf (CVE-2026-23864)](https://github.com/vercel/next.js/security/advisories/GHSA-h25m-26qc-wcjf)
- [Next.js, GHSA-9g9p-9gw9-jx7f (CVE-2025-59471)](https://github.com/vercel/next.js/security/advisories/GHSA-9g9p-9gw9-jx7f)
- [React, GHSA-xqc2-xf4c-x3h3 (CVE-2026-126187)](https://github.com/facebook/react/security/advisories/GHSA-xqc2-xf4c-x3h3)
- [Next.js, aggiornamento di sicurezza del 14 ottobre 2026](https://nextjs.org/blog/nextjs-security-update-october-14-2026)

[^xss]: Cross-Site Scripting, esecuzione di uno script estraneo nel contesto di una pagina.
[^csp]: Politica di sicurezza dei contenuti, abbreviata CSP.
[^owasp]: Open Worldwide Application Security Project, fondazione che pubblica guide sulla sicurezza delle applicazioni.
[^csrf]: Cross-Site Request Forgery, richiesta falsificata da un altro sito.
[^cors]: Cross-Origin Resource Sharing, le intestazioni con cui un server permette a pagine di altre origini di leggere le sue risposte.
[^orm]: Object-Relational Mapper, libreria che traduce operazioni su oggetti in comandi SQL.
[^cve]: Common Vulnerabilities and Exposures, il registro pubblico che assegna un codice alle vulnerabilità.
[^cvss]: Common Vulnerability Scoring System, scala di gravità da 0 a 10. Le versioni 3 e 4 calcolano il punteggio in modo diverso.
