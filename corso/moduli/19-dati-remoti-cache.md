---
titolo: Dati remoti e cache
parte: V Dal client al sistema
tappa: 10
durata: 130
prerequisiti: [2, 10, 12, 13, 14, 15, 18]
covers-paths:
  - step10_fullstack/src/rete/api.ts
  - step10_fullstack/src/rete/ganci.ts
  - step10_fullstack/src/ui/Salvataggio.tsx
  - step10_fullstack/server/api.ts
  - step10_fullstack/server/archivio.ts
  - step10_fullstack/vite.config.ts
  - step10_fullstack/prove/libreria.test.tsx
---

# 19. Dati remoti e cache

Che cosa possiede davvero un client quando mostra un ritmo letto dal server? Possiede una copia, vera nell'istante in cui è partita e da quel momento sempre meno certa. Questo modulo la segue: come arriva, per quanto ci si fida, chi la butta, e che cosa succede quando due persone modificano la stessa cosa partendo da due copie diverse.

## Che cosa saprai fare

- Separare lo stato del client dalla copia locale dello stato del server.
- Riconoscere una gara fra richieste e scegliere fra ignorare una risposta e annullare una richiesta.
- Progettare chiavi di cache e distinguere `staleTime` da `gcTime`.
- Scrivere un aggiornamento ottimistico che si ripristina se il server rifiuta.
- Usare gli ETag per due scopi opposti: risparmiare una lettura e impedire una scrittura.
- Spiegare che cosa controlla la stessa origine, che cosa concede CORS e perché il proxy di sviluppo può rompere una scrittura.

## Il problema

La griglia della tappa 9 è *stato del client*: nasce nel browser e il riduttore del modulo 14 ne è l'unico proprietario. La libreria della tappa 10 è *stato del server*. Vive in un database, può cambiare senza che il browser lo sappia, richiede un'attesa per essere letta e può non arrivare.

Trattare la seconda come la prima, con uno `useState` riempito da un `fetch`, sembra funzionare finché si prova da soli e in locale. I difetti escono con una rete lenta, due componenti che vogliono lo stesso dato, due schede aperte. Il problema è uno solo: gestire una cache.

## Un fetch in un effetto

Partiamo dalla versione ingenua, che non è nella tappa.

```tsx title="esempio"
useEffect(() => {
  fetch(`/api/ritmi/${id}`).then((r) => r.json()).then(setRitmo);
}, [id]);
```

L'utente apre il ritmo A e subito dopo B. La rete non promette che le due risposte arrivino nello stesso ordine: se A arriva per ultima, l'indirizzo dice B e la griglia mostra A. È una *gara* (race condition). Ci sono due rimedi, che si possono usare insieme.

```tsx title="esempio"
useEffect(() => {
  const controllo = new AbortController();
  leggiRitmo(id, controllo.signal)
    .then(setRitmo)
    .catch((errore) => {
      if (!controllo.signal.aborted) setErrore(errore);
    });
  return () => controllo.abort();
}, [id]);
```

`AbortController` fa rifiutare la promessa di `fetch` con un `AbortError` e permette al browser di interrompere il trasferimento. L'annullamento riguarda chi aspetta: il server può avere già completato il lavoro. Per una lettura non importa; per una scrittura significa che dopo un annullamento non sai se è avvenuta. L'altro rimedio è un flag `ignora`, messo a vero nella pulizia e controllato prima di scrivere lo stato, che scarta la risposta ma lascia finire il trasferimento.

La gara è corretta, il resto manca. Riaprendo A si riparte da zero, due componenti che chiedono lo stesso elenco fanno due richieste, un figlio che carica solo dopo il padre crea una cascata. Non ci sono nuovi tentativi né riletture. La documentazione di React elenca questi limiti e suggerisce il meccanismo del framework o una cache nel client.

C'è infine un difetto di `fetch` in sé: rifiuta la promessa quando la rete fallisce, non quando il server risponde 404 o 500. La tappa rimedia una volta sola.

```ts title="step10_fullstack/src/rete/api.ts"
async function chiedi(url: string, opzioni: RequestInit): Promise<Response> {
  const risposta = await fetch(url, opzioni);
  if (risposta.ok) return risposta;
  // ...
}
```

## Una cache con una chiave

TanStack Query mantiene una mappa da chiavi a dati e la collega ai componenti. Non sa niente di HTTP: conosce una funzione che restituisce una promessa e la chiave del dato a cui si riferisce.

```ts title="step10_fullstack/src/rete/ganci.ts"
const chiavi = {
  elenco: ['ritmi', 'elenco'] as const,
  ritmo: (id: string) => ['ritmi', 'singolo', id] as const,
  eliminazione: ['ritmi', 'eliminazione'] as const,
};
// ...
export const useRitmo = (id: string) =>
  useQuery({ queryKey: chiavi.ritmo(id), queryFn: ({ signal }) => leggiRitmo(id, signal) });
```

La chiave svolge il ruolo delle dipendenze di un effetto: deve contenere tutto ciò da cui dipende la risposta, altrimenti due letture con filtri diversi finiscono sulla stessa voce. Con la chiave giusta la gara di prima sparisce per costruzione, perché la risposta di A si deposita sotto A e chi osserva B non la vede. L'ordine gerarchico serve più avanti: `['ritmi']` è un prefisso di tutte.

Se due componenti montano con la stessa chiave mentre la richiesta è in corso, la condividono. È la *deduplicazione*, e permette a un componente di dichiarare il dato che gli serve invece di riceverlo dall'alto.

Due durate governano la voce. Finché `staleTime` non è trascorso il dato è fresco e nessuno lo richiede di nuovo; poi diventa *stantio*, si continua a mostrarlo e al prossimo pretesto parte una rilettura in secondo piano. I pretesti sono un nuovo componente che monta, la scheda che torna visibile, la rete che ritorna. `gcTime` dice per quanto si conserva una voce che nessun componente osserva.

| | `staleTime` | `gcTime` |
|---|---|---|
| Domanda | Posso fidarmi senza chiedere? | Posso buttarlo? |
| Parte da | Arrivo del dato | Ultimo osservatore che se ne va |
| Alla scadenza | Rilettura al prossimo pretesto, col vecchio dato visibile | Voce eliminata, si riparte dal caricamento |
| Predefinito | 0 | 5 minuti |

È la stessa idea di stale-while-revalidate del modulo 12, spostata dal server al client. Gli appunti di partenza concludono che la richiesta parte una sola volta e che l'interfaccia è sempre allineata al server: è troppo. Con `staleTime` a 0 ogni nuovo componente provoca una rilettura, e nessuna cache nel client può sapere che un dato è cambiato altrove.

La tappa sceglie 30 secondi.

```ts title="step10_fullstack/src/rete/ganci.ts"
      staleTime: 30_000,
      // Riprovare ha senso se la rete o il server hanno avuto un guasto, non se hanno detto di no.
      retry: (tentativi, errore) =>
        tentativi < 2 && !(errore instanceof ErroreApi && errore.stato < 500),
```

Di suo la libreria riprova tre volte una lettura fallita, con attese crescenti, anche se la risposta è un 404. Le scritture invece non vengono ripetute: un `POST` la cui risposta si è persa, ripetuto, può creare due ritmi. Senza rete, però, la libreria le terrebbe in attesa senza dirlo: la tappa imposta `networkMode: 'always'` per farle fallire subito.

Il segnale passato a `fetch` permette alla libreria di annullare una richiesta quando nessuno osserva più la chiave, riportando lo stato a quello di prima. Senza, la richiesta abbandonata prosegue e il risultato finisce comunque in cache.

## Scrivere: invalidare o anticipare

Dopo una scrittura le copie sono vecchie e lo sappiamo per certo. `invalidateQueries` marca stantie tutte le voci la cui chiave comincia con il prefisso, scavalcando `staleTime`, e rilegge subito quelle osservate. Quando la risposta contiene già il dato nuovo lo si deposita con `setQueryData`: `useSalvaRitmo` fa così per il ritmo salvato, dopo aver annullato un'eventuale rilettura in volo, e invalida l'elenco.

Un *aggiornamento ottimistico* anticipa l'esito. Eliminare una voce dall'elenco riesce quasi sempre, quindi la si toglie subito e la si rimette nei rari casi contrari.

```ts title="step10_fullstack/src/rete/ganci.ts"
    onMutate: async (id) => {
      dimenticaRifiutate(cache, id);
      await cache.cancelQueries({ queryKey: chiavi.elenco });
      const prima = cache.getQueryData<VoceElenco[]>(chiavi.elenco);
      cache.setQueryData<VoceElenco[]>(chiavi.elenco, (voci) => voci?.filter((v) => v.id !== id));
      return { tolta: prima?.find((v) => v.id === id) };
    },
    // Si rimette solo questa voce: ripristinare tutto l'elenco annullerebbe le altre eliminazioni in corso.
    onError: (_errore, _id, contesto) => {
      const tolta = contesto?.tolta;
      if (!tolta) return;
      cache.setQueryData<VoceElenco[]>(chiavi.elenco, (voci = []) =>
        [...voci.filter((v) => v.id !== tolta.id), tolta].sort((a, b) => b.aggiornato.localeCompare(a.aggiornato)));
    },
    onSuccess: (_esito, id) => cache.removeQueries({ queryKey: chiavi.ritmo(id) }),
    // Senza attendere: restituire la promessa terrebbe nascosto l'errore fino alla fine della rilettura.
    onSettled: () => { void cache.invalidateQueries({ queryKey: chiavi.elenco }); },
```

Ogni passo risponde a un guasto preciso. `cancelQueries` ferma una lettura partita prima, che arrivando dopo rimetterebbe in elenco la voce tolta. La voce `tolta`, messa da parte, permette il ripristino. `onSettled` rilegge in ogni caso, perché anche dopo un successo l'elenco vero può contenere altre novità. `dimenticaRifiutate` toglie gli avvisi dei tentativi precedenti, che stanno nel registro delle mutazioni e non nel componente: la risposta può arrivare quando chi ha premuto Elimina è già su un'altra vista.

Molti esempi, e la prima stesura della tappa, fotografano invece l'elenco intero. Con due eliminazioni di seguito, se fallisce la prima ricompare anche la seconda; se falliscono entrambe, la seconda fotografia, scattata quando la prima voce mancava già, la fa sparire di nuovo, e senza rete la rilettura non corregge. Quando il dato appare in un solo punto, la documentazione suggerisce un'alternativa più semplice: mostrare la modifica pendente nell'interfaccia senza toccare la cache.

L'ottimismo va riservato alle operazioni il cui fallimento è raro e facile da spiegare. Il salvataggio di un ritmo non lo usa: può fallire per un conflitto, e lì decide l'utente. Un 404 sull'eliminazione vale invece come riuscita, perché lo stato richiesto c'è già.

## Validatori HTTP: leggere meno, scrivere sicuri

Sotto la cache della libreria c'è quella HTTP del browser. Il server accompagna ogni lettura riuscita con un *ETag*, un'etichetta della versione, e con `Cache-Control: no-cache`, che come nel modulo 12 permette di conservare e obbliga a chiedere conferma. Alla lettura successiva il browser aggiunge da solo `If-None-Match`, e se nulla è cambiato riceve 304 senza corpo.

```ts title="step10_fullstack/server/api.ts"
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'no-cache');
  const noti = req.headers['if-none-match']?.split(',').map((e) => e.trim().replace(/^W\//, ''));
  if (noti?.includes(etag) || noti?.includes('*')) {
    res.writeHead(304).end();
    return;
  }
```

Il codice del client non se ne accorge: il browser unisce il 304 al corpo conservato e consegna a `fetch` un 200. La cache della libreria evita la richiesta, quella HTTP soltanto il corpo della risposta. Nella tappa risparmia banda e non lavoro del server, perché l'impronta dell'elenco si calcola dopo aver interrogato il database.

La stessa etichetta risolve un problema più serio. Anna e Bruno aprono la versione 1 dello stesso ritmo. Anna salva. Bruno, che non lo sa, salva a sua volta e cancella il lavoro di Anna senza che nessuno riceva un errore. È l'*aggiornamento perduto*. La *concorrenza ottimistica* lascia lavorare tutti e verifica alla fine: la scrittura porta `If-Match` con l'etichetta di partenza e il server procede solo se è ancora quella corrente.

```ts title="step10_fullstack/server/archivio.ts"
      .prepare('UPDATE ritmi SET nome = ?, brano = ?, versione = versione + 1, aggiornato = ? WHERE id = ? AND versione = ? RETURNING *')
```

Il confronto vive nella `WHERE`, nello stesso comando che scrive: leggere la versione, confrontarla in JavaScript e poi scrivere lascerebbe un varco fra i due passi. Per lo stesso motivo `RETURNING` consegna la riga appena scritta: rileggerla potrebbe dare quella di un altro processo. Se nessuna riga è cambiata e il ritmo esiste, la risposta è 412; se `If-Match` manca del tutto è 428, perché questa API pretende la precondizione. `If-Match` richiede un confronto forte, cioè versioni identiche, mentre a `If-None-Match` ne basta uno debole.

C'è un caso in cui il 412 mentirebbe. Bruno salva, il server scrive la versione 2 e la risposta si perde per strada. Bruno riprova con `"v1"` e leggerebbe che qualcuno ha modificato il ritmo: quel qualcuno è lui. Lo standard permette di rispondere con un successo quando la modifica risulta già applicata, e il server lo fa se la versione è quella subito dopo e il contenuto è identico. Riprovare diventa innocuo, purché Bruno non abbia toccato altro nel frattempo. Per la creazione non basta: ogni `POST` produce un identificatore nuovo, e servirebbe che lo scegliesse il client.

Resta da decidere quale versione inviare, e qui la cache tende una trappola.

```tsx title="step10_fullstack/src/ui/Salvataggio.tsx"
  const [base, setBase] = useState(ritmo ? { id: ritmo.id, versione: ritmo.versione, nome: ritmo.nome } : null);
```

Copiare una proprietà nello stato è di solito un errore, e qui è la cosa giusta. Mentre Bruno modifica, la sua scheda torna visibile dopo più di 30 secondi e la libreria rilegge il ritmo in secondo piano: ora `ritmo.versione` vale 2. Con quel numero il server accetterebbe, e il lavoro di Anna sparirebbe. La versione da inviare è quella su cui è nata la modifica, non l'ultima nota: lo fissa la prova `un aggiornamento in secondo piano non fa passare per nuova una modifica nata sulla versione vecchia`.

Al 412 l'interfaccia conserva le modifiche e propone di caricare l'altra versione, con Annulla per ritrovare la propria. Il nome non sta nella storia di Annulla: per questo `base` lo ricorda, e un nome cambiato a mano resta quello scritto.

L'eliminazione della tappa non chiede `If-Match`: si può cancellare anche una versione che non si è mai vista. È una semplificazione, e in un'applicazione condivisa andrebbe tolta.

## Stessa origine, CORS e proxy

Un'*origine* è la terna schema, host e porta. `http://localhost:5180` e `http://localhost:3009` sono due origini. La *politica della stessa origine* impedisce a una pagina di leggere le risposte di un'altra: senza, qualunque sito potrebbe leggere la tua posta usando i cookie del tuo browser.

CORS[^cors] è il permesso, non il divieto, al contrario di quanto dicono gli appunti in un paio di punti. Il server dichiara con `Access-Control-Allow-Origin` chi può leggere, e il browser allenta la regola. L'errore nella console dice quindi che il browser ha nascosto la risposta, mentre il server può aver eseguito la richiesta. E CORS non protegge l'API: `curl` e qualunque altro server la chiamano senza chiedere niente. Autenticazione e autorizzazione restano necessarie, e il modulo 20 riparte da lì.

[^cors]: Cross-Origin Resource Sharing, condivisione di risorse fra origini diverse.

Alcune richieste sono *semplici*: `GET`, `HEAD` o `POST`, con poche intestazioni ammesse e un corpo di tipo modulo o testo. Il browser le spedisce subito, perché un form HTML poteva già farlo. Per le altre invia prima un *preflight*, una richiesta `OPTIONS` che chiede il permesso. `Content-Type: application/json`, `If-Match`, `PUT` e `DELETE` lo provocano tutti. Il server della tappa risponde 405 a `OPTIONS` e non concede nulla, quindi le scritture di un'altra origine si fermano prima di partire.

Fra origini diverse, inoltre, JavaScript non può leggere `ETag` se il server non lo elenca in `Access-Control-Expose-Headers`. La tappa non ne ha bisogno, perché ricava la versione dal corpo.

In produzione un solo processo Node serve API e file, da una sola origine. In sviluppo i processi sono due, e il *proxy* di Vite li fa sembrare uno: il browser parla con la porta 5180, e Vite inoltra al server ciò che comincia con `/api`. Da programma a programma la politica della stessa origine non esiste.

```ts title="step10_fullstack/vite.config.ts"
    // La forma a oggetto conserva Host: quella breve lo riscrive e il server, che lo confronta con
    // Origin, rifiuterebbe ogni scrittura.
    proxy: { '/api': { target: 'http://127.0.0.1:3009' } },
```

Questo commento viene da un guasto vero. Il server rifiuta le scritture in cui `Origin` non coincide con `Host`. La prima versione della tappa usava la forma breve, `'/api': 'http://127.0.0.1:3009'`, che in Vite 8 equivale ad attivare `changeOrigin`: a dispetto del nome, l'opzione riscrive `Host` e lascia `Origin` com'è, con la porta 5180. Ho riprodotto il caso con la stessa scrittura inviata in tre modi.

| Percorso della richiesta | Risposta |
|---|---|
| Diretta al server | 422, il dato di prova era incompleto |
| Proxy in forma breve | 403, origine non ammessa |
| Proxy in forma a oggetto | 422, come la richiesta diretta |

Le letture funzionavano in tutti i casi, quindi l'applicazione sembrava sana finché non si salvava. `changeOrigin: true`, spesso copiato come rimedio per CORS, serve quando il server di destinazione sceglie il sito in base a `Host`.

## E i Server Component?

Un componente server del modulo 13 legge il database durante il rendering e spedisce il risultato, senza chiave, stato di attesa nel client né gara. È un'istantanea: rileggerla, condividerla fra viste interattive o anticipare una modifica richiede un altro meccanismo. Se i componenti client hanno bisogno di una cache condivisa nel browser, la guida di Next consiglia una libreria come TanStack Query. I due modi si combinano, con il server che precarica la cache e la consegna attraverso `HydrationBoundary`, purché si decida chi possiede il dato: se un componente server mostra il numero dei ritmi e uno client l'elenco, la rilettura del secondo non aggiorna il primo.

Per la drum machine, un editor in cui quasi tutto è interattivo, la cache nel client è la scelta più semplice. Il costo si misura: la tappa 10 pesa circa 111 kB di JavaScript con gzip contro i circa 74 della tappa 9, secondo i resoconti di Vite, e nella differenza ci sono anche la validazione con Zod, le rotte e le nuove viste.

## Esperimento guidato

In `step10_fullstack`, dopo `npm install`, apri due terminali: `npm run dev:server` nel primo, `npm run dev:client` nel secondo. Poi apri `http://localhost:5180` e salva un ritmo.

1. Nel pannello Rete, con la cache attiva, ricarica la pagina due volte e guarda `/api/ritmi`. La seconda richiesta porta `If-None-Match` e la risposta è 304. Se vedi sempre 200, controlla che "Disattiva cache" sia spento. Una richiesta annullata in più è l'effetto di StrictMode, che in sviluppo monta i componenti due volte.

2. Vai alla bozza, poi di nuovo sul ritmo, entro 30 secondi: nessuna richiesta per quel ritmo. Aspetta più di 30 secondi, spostati su un'altra scheda e torna: il dato era stantio e il ritorno sulla scheda è un pretesto per rileggerlo.

3. Rallenta la rete dagli strumenti di sviluppo ed elimina un ritmo che non stai modificando. La voce sparisce prima che la risposta arrivi.

4. Salva un altro ritmo, torna alla bozza, ferma il server con Ctrl+C e prova a eliminarlo. La voce sparisce, poi ritorna insieme al messaggio. Riavvia il server.

5. Provoca un conflitto. Apri lo stesso ritmo in due schede, modifica e salva nella prima, poi modifica e salva nella seconda. La seconda riceve 412. Controlla nella richiesta che `If-Match` valga ancora `"v1"`, anche se, tornando visibile dopo più di 30 secondi, la scheda ha riletto il ritmo.

6. Rendi visibile la politica della stessa origine. Dalla console della pagina su 5180 esegui `await fetch('http://127.0.0.1:3009/api/ritmi')`. La promessa viene rifiutata, ma la richiesta è una `GET` semplice e il server l'ha eseguita. Ripeti con `curl.exe -i http://127.0.0.1:3009/api/ritmi`: la risposta arriva.

7. In una copia del progetto sostituisci il proxy con la forma breve. L'elenco si carica, il salvataggio riceve 403.

## Errori frequenti

Copiare i dati della query in uno `useState` per comodità. La copia non segue più la cache e nascono due verità. L'eccezione è una bozza di modifica, che deve restare ferma mentre il server cambia: è il caso di `base`.

Mettere `Access-Control-Allow-Origin: *` per far sparire un errore. Autorizza qualunque sito a leggere la risposta, e con i cookie il browser lo rifiuta comunque.

Rispondere al 412 ripetendo il `PUT` con l'etichetta nuova. Si riottiene l'aggiornamento perduto, con un passaggio in più.

Installare il pacchetto `react-query`, citato negli appunti: è il vecchio nome. Quello attuale è `@tanstack/react-query`.

## Laboratorio

La cartella è `laboratori/19-mini-cache-query/`. Scrivi l'impronta stabile di una chiave, poi una cache con deduplicazione, scadenza, invalidazione per prefisso, annullamento e raccolta. L'orologio è iniettato, come nel laboratorio 12. Il terzo esercizio è un aggiornamento ottimistico con ripristino, il quarto la valutazione delle precondizioni dal lato del server.

Da `corso/`:

```powershell title="esempio"
node --test laboratori/19-mini-cache-query/prova.test.mjs
```

Per eseguire la soluzione di riferimento:

```powershell title="esempio"
$env:SOLUZIONE=1; node --test laboratori/19-mini-cache-query/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Un indizio per la risposta tardiva: un flag nella voce non basta, perché dopo l'annullamento può essere già partita una seconda richiesta. Chiediti se il caricamento che sta finendo è ancora *quello* registrato, e fai lo stesso controllo quando lo togli.

## Domande di verifica

1. Perché usare `ritmo.versione` letto dalla cache al momento di salvare annulla la protezione di `If-Match`?

<details><summary>Risposta</summary>

La cache può essersi aggiornata dopo l'inizio della modifica. L'etichetta sarebbe quella corrente e il server accetterebbe, ma il contenuto inviato deriva da una versione precedente. La precondizione deve descrivere il punto di partenza della modifica.

</details>

2. Che cosa succede se si toglie `cancelQueries` dall'eliminazione ottimistica?

<details><summary>Risposta</summary>

Una lettura dell'elenco partita prima può arrivare dopo la modifica della cache e riscriverla con la voce appena tolta. Il difetto dipende dai tempi, quindi in locale si vede di rado.

</details>

3. La console segnala un errore CORS su una `POST` con `Content-Type: text/plain`. Il server l'ha eseguita?

<details><summary>Risposta</summary>

Può averla eseguita. È una richiesta semplice: parte senza preflight e il browser nasconde soltanto la risposta. Con `application/json` ci sarebbe stato un `OPTIONS`, e senza permesso la `POST` non sarebbe partita. Il server della tappa rifiuta comunque un corpo che non sia JSON, e controlla `Origin`.

</details>

4. Perché un proxy di sviluppo risolve il problema delle due origini senza alcuna intestazione CORS?

<details><summary>Risposta</summary>

Il browser parla con una sola origine, quella di Vite, quindi non applica restrizioni. La seconda tratta collega due programmi, e la politica della stessa origine è una regola dei browser.

</details>

## Limite e passo successivo

La cache rende tollerabile la distanza fra client e server, non la elimina. Due schede si accorgono l'una dell'altra soltanto quando rileggono; per saperlo subito servirebbe un canale aperto dal server, con Server-Sent Events o WebSocket. E le modifiche fatte senza rete falliscono, non vengono messe in coda.

Abbiamo anche dato per buono che il corpo inviato fosse un ritmo ben formato e che chi scrive ne avesse il diritto. Il [modulo 20](20-validazione-sicurezza.md) toglie entrambe le assunzioni.

## Fonti

- [React, useEffect: Fetching data with Effects](https://react.dev/reference/react/useEffect)
- [TanStack Query, Important Defaults](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults)
- [TanStack Query, Query Invalidation](https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation)
- [TanStack Query, Query Cancellation](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation)
- [TanStack Query, Optimistic Updates](https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates)
- [TanStack Query, Mutations](https://tanstack.com/query/latest/docs/framework/react/guides/mutations)
- [TanStack Query, Advanced Server Rendering](https://tanstack.com/query/latest/docs/framework/react/guides/advanced-ssr)
- [Next.js, Client-side data fetching](https://nextjs.org/docs/app/guides/client-side-data-fetching)
- [RFC 9110, HTTP Semantics: If-Match e If-None-Match](https://www.rfc-editor.org/rfc/rfc9110.html)
- [RFC 9111, HTTP Caching](https://www.rfc-editor.org/rfc/rfc9111.html)
- [MDN, If-Match](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/If-Match)
- [MDN, 428 Precondition Required](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/428)
- [MDN, Cross-Origin Resource Sharing](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)
- [Vite, Server Options: proxy](https://vite.dev/config/server-options)
