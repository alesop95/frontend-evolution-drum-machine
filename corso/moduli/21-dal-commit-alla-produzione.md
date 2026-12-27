---
titolo: Dal commit alla produzione
parte: V Dal client al sistema
tappa: 10
durata: 150
prerequisiti: [8, 17, 18, 19, 20]
covers-paths:
  - step10_fullstack/package.json
  - step10_fullstack/server/configurazione.ts
  - step10_fullstack/server/avvio.ts
  - step10_fullstack/server/statici.ts
  - step10_fullstack/server/archivio.ts
  - step10_fullstack/server/api.ts
---

# 21. Dal commit alla produzione

Che cosa deve accadere perché il codice che funziona sulla tua macchina funzioni su un'altra, resti in piedi quando nessuno lo guarda e si possa sostituire senza perdere una richiesta? Il modulo segue la tappa 10 lungo questo tratto: configurazione, controlli, artefatto, processo, arresto, cache, database. Di ogni passaggio cerca il punto in cui due momenti diversi vengono scambiati per uno solo.

Le prove di questo modulo sono state eseguite su Windows 11 con Node 26. Docker, un server Linux, un proxy inverso e un servizio di integrazione continua non erano disponibili: le parti che li riguardano si basano sulla documentazione citata, e i loro esempi non sono stati eseguiti. Ctrl+C è stato provato inviando alla console lo stesso evento da un programma.

## Che cosa saprai fare

- Dire per ogni variabile di configurazione chi la legge e in quale momento, e prevedere che cosa succede cambiandola dopo.
- Assegnare ogni controllo al posto giusto fra editor, commit e integrazione continua.
- Costruire un artefatto a partire dal lockfile e spiegare che cosa quel procedimento non garantisce.
- Scrivere un arresto ordinato e coordinarne il tempo con chi manda il segnale.
- Scegliere le intestazioni di cache per il documento e per gli asset, e ordinare migrazione e rilascio in modo da poter tornare indietro.

## Il problema

In sviluppo la tappa 10 è fatta di due processi, Vite e il server Node visti nel modulo 19: ognuno riparte quando un file cambia, gli errori compaiono in un terminale aperto e il database è un file che si può cancellare. In produzione c'è un processo solo, `node server/avvio.ts`, che risponde alle API e consegna i file già costruiti. Nessuno guarda il terminale, il file dei dati è quello vero e ogni riavvio interrompe qualcuno.

Si distinguono almeno tre *ambienti*. In sviluppo si cambia il codice, in prova si verifica l'artefatto in condizioni simili a quelle reali con dati finti, in produzione lo si usa. Un ambiente di prova con un'altra versione di Node, un altro database o una build diversa collauda qualcos'altro.

## Configurazione: chi la legge, e quando

Una *variabile d'ambiente* è una coppia di testi che il sistema operativo consegna a un processo quando lo avvia. Tiene fuori dal codice ciò che cambia da un ambiente all'altro.

La tappa 10 legge l'ambiente in un solo punto, con lo stesso strumento usato per le richieste:

```ts title="step10_fullstack/server/configurazione.ts"
  // Solo cifre: la conversione di z.coerce leggerebbe una variabile vuota come 0, cioè una porta a caso.
  PORTA: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(0).max(65535)).default(3009),
  // Solo la macchina locale, se non si chiede altro: esporre il servizio è una scelta esplicita.
  INDIRIZZO: z.string().min(1).default('127.0.0.1'),
```

Se una variabile non è valida, il processo si ferma prima di aprire la porta. Il messaggio nomina le variabili e omette i valori, perché finirà in un registro letto da più persone.

Quel codice gira all'avvio, quindi un valore nuovo richiede un riavvio e nessuna ricostruzione. Il browser invece non ha variabili d'ambiente: Vite sostituisce `import.meta.env.VITE_NOME` con un testo mentre costruisce i file, e Next.js fa lo stesso con `process.env.NEXT_PUBLIC_NOME`. Da quel momento il valore è una costante dentro il JavaScript.

| Dove si legge | Quando | Per cambiarla |
|---|---|---|
| `process.env` nel server Node | all'avvio del processo | riavviare |
| `import.meta.env.VITE_*` | durante `vite build` | ricostruire e ripubblicare |
| `process.env.NEXT_PUBLIC_*` nel codice client | durante `next build` | ricostruire e ripubblicare |
| `process.env` in una pagina Next.js prerenderizzata | durante `next build` | ricostruire, o rendere dinamica la pagina |

La tabella corregge un appunto molto diffuso, secondo cui un'unica build attraversa tutti gli ambienti. Vale per il codice del server, ma con una variabile pubblica incorporata l'artefatto costruito per la prova contiene l'indirizzo della prova. Le uscite sono due: ricostruire per ogni ambiente, sapendo che non si pubblica più lo stesso file provato, oppure far leggere al client la configurazione dal proprio server. La tappa 10 evita la questione, perché il client chiama `/api` sulla propria origine.

I file `.env` sono una comodità per caricare queste variabili. In Next.js la ricerca procede da `process.env` a `.env.$(NODE_ENV).local`, `.env.local`, `.env.$(NODE_ENV)` e `.env`, fermandosi al primo valore trovato: una variabile già presente nel processo vince su tutti. `.env.local` viene ignorato quando `NODE_ENV` vale `test`. Un segreto non va in un file sotto controllo di versione. Se ci è finito, toglierlo con un commit successivo non basta, perché resta nella storia: si sostituisce il segreto.

## Controlli: vicino a chi scrive, poi lontano

Un controllo vale di più quanto prima arriva e quanto meno si può saltare: due qualità che stanno in posti diversi, e per questo lo stesso controllo compare spesso due volte.

Git esegue lo script `pre-commit` prima di creare un commit e rinuncia se termina con un codice diverso da zero. Strumenti come Husky distribuiscono quello script insieme al progetto, perché la cartella `.git/hooks` non viene clonata; `lint-staged` limita il lavoro ai file preparati per il commit. È un aiuto locale, e `git commit --no-verify` lo salta. Deve quindi essere rapido: formattazione e analisi statica dei file toccati stanno bene lì, una suite lunga sta meglio prima del push o sul server.

L'*integrazione continua*[^ci] ripete i controlli su una macchina pulita dopo il push. Scopre ciò che la macchina dello sviluppatore nasconde: un file mai aggiunto, una dipendenza installata a mano, una differenza fra maiuscole e minuscole nei nomi, che Windows di solito tollera e Linux no. Se il repository la richiede per unire le modifiche, è anche difficile da aggirare. Per la tappa 10 un flusso minimo su GitHub Actions avrebbe questa forma:

```yaml title="esempio"
on: [push, pull_request]
permissions:
  contents: read
jobs:
  controlli:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v7
        with:
          node-version: 26
          cache: npm
      - run: npm ci
      - run: npm run prove
      - run: npm run build
```

`permissions` riduce ciò che il flusso può fare al repository. I segreti, quando servono, si prendono dal deposito della piattaforma e non si scrivono nel file. Questo repository ha un flusso suo, più ampio, in `.github/workflows/prove.yml`, che indica ogni azione con l'impronta di un commit invece che con un'etichetta come `v6`: un'etichetta si può spostare su altro codice, un'impronta no.

*Consegna continua* e *rilascio continuo* cominciano dopo. Con la prima ogni versione che supera i controlli è pronta e una persona decide quando pubblicarla; con il secondo la pubblicazione è automatica.

Una suite verde va letta con attenzione. Se le prove che toccano il database si saltano quando manca l'indirizzo, l'assenza della configurazione produce un successo. Il numero delle prove eseguite e di quelle saltate è parte dell'esito.

## L'artefatto e il lockfile

`package.json` dichiara intervalli, il *lockfile* registra le versioni scelte per l'intero albero, con le loro impronte. `npm install` può aggiornare il secondo. `npm ci` richiede che esista, si ferma se non concorda con `package.json`, cancella `node_modules` e non scrive nessuno dei due file. In un ambiente automatico si usa `npm ci`, perché un'installazione che modifica i propri dati di partenza non è ripetibile.

Negli appunti compare, fra i rimedi a una build guasta su un server, la cancellazione del lockfile seguita da una nuova installazione. Così si sostituiscono in blocco le versioni provate con altre mai provate. Se il lockfile è sbagliato si corregge in sviluppo, si riprova e si pubblica il risultato.

Il lockfile non rende la build identica bit per bit: restano fuori la versione di Node, il sistema operativo, le variabili incorporate. La tappa 10 dichiara `"engines": { "node": ">=24" }`, che per npm è di norma un avviso e non un blocco. La versione esatta va fissata dove si costruisce e dove si esegue.

Il server della tappa 10 non ha un passo di compilazione, perché Node esegue i suoi file `.ts` senza controllarli. Il controllo dei tipi sta soltanto in `npm run build`: chi copia il server in produzione senza passare da lì non lo avrà mai eseguito.

## Un processo che qualcuno deve tenere in piedi

Un sito statico è una cartella: basta un server che consegni file. Un server Node è un processo, può terminare per un errore non gestito, e al riavvio della macchina non riparte da solo. Serve un *gestore di processi*, che lo avvia, lo sorveglia e ne raccoglie i messaggi. Su Linux può essere systemd, oppure PM2, oppure il motore dei container.

Davanti al processo sta di solito un *proxy inverso*, un server che riceve le connessioni pubbliche e le inoltra a quello interno. Gestisce HTTPS, richieste malformate, connessioni lente, dimensioni e frequenza, e la documentazione di Next.js lo raccomanda per chi ospita da sé. Per la tappa 10 significa lasciare `INDIRIZZO` a `127.0.0.1`, così che dall'esterno si passi solo dal proxy, e inoltrare l'intestazione `Host` originale, da cui dipendono i controlli del modulo 20. Il nome pubblico va aggiunto a `NOMI`, altrimenti ogni richiesta riceve 421.

Un *container* racchiude il processo con il suo filesystem e le sue dipendenze. Risolve la differenza fra le macchine e non sostituisce né il proxy né la configurazione. Per la tappa 10 potrebbe nascere da questo file, anch'esso non eseguito:

```dockerfile title="esempio"
FROM node:26-slim AS costruzione
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:26-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=costruzione /app/dist ./dist
COPY server ./server
COPY condiviso ./condiviso
COPY src/dominio ./src/dominio
RUN mkdir dati && chown node dati
USER node
ENV INDIRIZZO=0.0.0.0
CMD ["node", "server/avvio.ts"]
```

Accanto serve un `.dockerignore` con `node_modules`, `dist` e `dati`: senza, `COPY . .` sovrascrive le dipendenze appena installate con quelle della tua macchina, che possono contenere programmi per un altro sistema. `src/dominio` serve anche al server, perché lo schema condiviso importa da lì le costanti. `USER node` toglie al processo i privilegi di amministratore. `INDIRIZZO=0.0.0.0` è necessario perché dentro un container `127.0.0.1` indica il container stesso; se lo si raggiunge con un nome diverso da `localhost`, quel nome va in `NOMI`. La forma a elenco di `CMD` avvia Node direttamente: con la forma testuale, o con `npm run avvia`, ci sarebbe un intermediario, e secondo la documentazione di Docker la shell non inoltra i segnali. La cartella `dati` va poi montata su un volume, altrimenti i ritmi spariscono con il container.

## Fermarsi bene

Ogni aggiornamento comincia spegnendo qualcosa. Chi gestisce il processo manda un *segnale*, una notifica del sistema operativo: `SIGTERM` chiede di terminare, `SIGINT` è quello di Ctrl+C. Senza un gestore, Node esce subito e le richieste in corso muoiono. La tappa 10 li ascolta entrambi:

```ts title="step10_fullstack/server/avvio.ts"
let inArresto = false;
function arresta(): void {
  if (inArresto) return;
  inArresto = true;
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(() => {
    archivio.chiudi();
    console.log('Arresto completato');
  });
  server.closeIdleConnections();
}
process.on('SIGTERM', arresta);
process.on('SIGINT', arresta);
```

L'ordine segue le dipendenze. Prima si smette di accettare connessioni, poi si aspetta che le richieste in corso finiscano, infine si chiude il database che quelle richieste stavano usando. Il timer impone un limite, perché una connessione che non termina bloccherebbe tutto; `unref` gli impedisce di tenere vivo il processo quando il resto ha finito. Nel caso buono non serve `process.exit`: il processo termina quando non ha più nulla da fare, con codice 0.

Quei dieci secondi vanno confrontati con la pazienza di chi ha mandato il segnale. `docker stop` ne concede dieci ai container Linux, poi uccide il processo: due limiti uguali fanno una gara, e il ramo che esce con codice 1 può non essere mai eseguito. PM2 manda `SIGINT` e per impostazione predefinita aspetta 1,6 secondi. Chi sta fuori, qui il gestore, deve aspettare più a lungo di chi sta dentro, altrimenti abbandona un lavoro che sta per riuscire. Vale per ogni catena di tempi massimi: in un caso degli appunti un livello intermedio smetteva di aspettare dopo 2 minuti, mentre quello interno poteva lavorare legittimamente per 12 e mezzo.

Su Windows Ctrl+C arriva al gestore di `SIGINT`, mentre `SIGTERM` inviato da un altro programma termina il processo senza condizioni: lanciando un processo figlio con un gestore registrato e chiamando `figlio.kill('SIGTERM')`, il gestore non viene eseguito. L'arresto ordinato per `SIGTERM` si verifica quindi sulla piattaforma di destinazione.

Il *controllo di salute* è la domanda opposta: sei in grado di lavorare? `/api/salute` interroga il database prima di rispondere 200. Conviene distinguere due usi. Per decidere se riavviare un processo basta sapere se risponde; per decidere se mandargli traffico occorre sapere se può servirlo. Usare il secondo criterio per il primo scopo fa riavviare in ciclo tutti i server quando il guasto è nel database.

Con un solo processo resta comunque un intervallo fra l'arresto del vecchio e l'avvio del nuovo. Per eliminarlo servono almeno due istanze sostituite una alla volta, come fa `pm2 reload` in modalità cluster, mentre `pm2 restart` ferma e riparte. La tappa 10 tiene i dati in un file SQLite locale, pensato per un solo processo: più istanze, o più macchine, richiederebbero un altro database.

## Cache, schede vecchie e ritorno indietro

Il modulo 18 ha separato rotte e file, e spiegato perché il documento e gli asset hanno regole di cache diverse:

```ts title="step10_fullstack/server/statici.ts"
        // Il nome degli asset contiene l'impronta del contenuto: un file nuovo ha un nome nuovo.
        'Cache-Control': percorso.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
```

Il server non invia però un `ETag` per il documento, e la conferma imposta da `no-cache` costa sempre una risposta completa. Con un file di mezzo kilobyte importa poco, con uno grande conviene aggiungerlo.

Resta un caso che nessuna intestazione risolve. Una scheda aperta prima dell'aggiornamento conosce i nomi vecchi, e se il rilascio ha cancellato quei file un pezzo caricato in ritardo riceve 404. Il rimedio è conservare per un certo tempo gli asset della versione precedente: i nomi non si scontrano, proprio perché contengono l'impronta. La stessa scheda parlerà con la nuova API, che deve quindi accettare per qualche tempo le richieste del client precedente.

Il database è la parte che non si sostituisce copiando una cartella. Una *migrazione* è un passo che trasforma lo schema esistente, e la tappa 10 le tiene in un elenco ordinato:

```ts title="step10_fullstack/server/archivio.ts"
    for (const [i, sql] of MIGRAZIONI.entries()) {
      if (i < fatte) continue;
      // Schema e contatore cambiano insieme oppure non cambiano: una migrazione a metà non esiste.
      this.#db.exec(`BEGIN; ${sql}; PRAGMA user_version = ${i + 1}; COMMIT`);
    }
```

`user_version` è un numero conservato nel file SQLite e ricorda quanti passi sono stati eseguiti. Una migrazione già pubblicata non si corregge: se ne aggiunge un'altra, perché chi l'ha eseguita non la eseguirà di nuovo.

Tornare alla versione precedente significa rimettere l'artefatto di prima, che va quindi conservato. Il codice torna indietro, lo schema no: se la nuova versione ha rinominato una colonna, quella vecchia non trova più i suoi dati. Si procede allora in due rilasci: il primo aggiunge la colonna nuova lasciando la vecchia e scrive in entrambe, il secondo elimina la vecchia quando non serve più a nessuno. Fra i due si può tornare indietro. Prima di una modifica che cancella dati serve una copia, e una copia vale quando si è provato a ripristinarla.

Dopo il rilascio si guarda. Bastano poche misure legate a chi usa il programma: quante richieste falliscono, quanto aspettano le più lente, quante volte il processo è ripartito, quanto spazio resta sul disco. A ogni riga di registro servono un istante, la versione in esecuzione e un identificativo della richiesta; corpi, cookie e segreti ne restano fuori. La tappa 10 scrive soltanto gli errori imprevisti sulla console, quindi la raccolta è compito di chi la ospita.

## Esperimento guidato

Lavora su una copia di `step10_fullstack`, perché il primo passo modifica un sorgente. La copia comprende `node_modules` e può richiedere qualche minuto. Da PowerShell, nella cartella del progetto:

```powershell title="esempio"
Copy-Item -Recurse step10_fullstack $env:TEMP\tappa10
Set-Location $env:TEMP\tappa10
Add-Content src\main.tsx 'console.log(import.meta.env.VITE_PROVA, import.meta.env.PROVA_SERVER);'
$env:VITE_PROVA='valore-di-prova'; $env:PROVA_SERVER='resta-sul-server'
npx vite build
```

1. Cerca un valore alla volta: `Select-String -Path dist\assets\*.js -Pattern 'valore-di-prova' -Quiet` risponde `True`, la stessa ricerca con `'resta-sul-server'` risponde `False`. Il prefisso ha deciso che cosa pubblicare. Cercandoli insieme vedresti comunque solo il primo, perché `Select-String` riporta una corrispondenza per riga e il file prodotto ha righe lunghissime.

2. Cambia `$env:VITE_PROVA`, avvia il server con `npm run avvia` e guarda la console del browser. Compare ancora il valore vecchio, perché nessuno ha ricostruito.

3. Ferma il server, imposta `$env:PORTA='80a'` e riavvia. Il processo termina subito nominando `PORTA`, senza ripetere il valore. Poi rimuovi la variabile con `Remove-Item Env:PORTA`.

4. Riavvia e confronta `curl.exe -I http://127.0.0.1:3009/` con la stessa richiesta verso uno dei file in `dist\assets`. Il documento porta `no-cache`, l'asset un anno e `immutable`.

5. Chiedi un asset inesistente, per esempio `/assets/vecchio-123.js`. Ricevi 404. È ciò che vedrebbe una scheda rimasta aperta se il rilascio avesse cancellato i file precedenti.

6. Premi Ctrl+C nel terminale del server e cerca la riga `Arresto completato`. Il gestore di `SIGINT` ha chiuso il server e poi il database. Se dopo compare `Terminate batch job (Y/N)?`, la domanda viene dallo script con cui Windows lancia npm: rispondi `y`.

7. Cancella `node_modules` ed esegui `npm ci`, poi modifica a mano in `package.json` la versione richiesta di `zod` in `^3.0.0` e riprova. La seconda volta il comando si rifiuta, perché i due file non concordano più.

## Errori frequenti

Convertire prima di controllare. La prima stesura della tappa 10 leggeva la porta con `z.coerce.number()` e un minimo di 0. Una riga `PORTA=` lasciata vuota superava il controllo, perché `Number('')` vale 0, e la porta 0 chiede al sistema operativo una porta libera qualsiasi: il processo partiva e nessuno lo trovava.

Costruire direttamente sul server di produzione, sopra la versione in esecuzione. Durante la build i file serviti sono un misto, e se la build fallisce non c'è più una versione buona a cui tornare. Si costruisce altrove e si sostituisce alla fine.

## Laboratorio

La cartella è `laboratori/21-ambiente-e-arresto/`. Il primo esercizio legge l'ambiente secondo uno schema e riporta tutti i problemi in un solo errore, nascondendo i valori segreti. Il secondo maschera i segreti in un messaggio qualsiasi, con due casi da non sottovalutare: segreti che contengono caratteri speciali e segreti contenuti l'uno nell'altro. Il terzo costruisce la sequenza di arresto, con risorse chiuse in ordine inverso, un limite di tempo e una sola uscita.

L'orologio arriva da fuori, come nel modulo 04: le prove fanno passare dieci secondi in un istante, quindi il ramo della scadenza si verifica a ogni esecuzione. Da `corso/`:

```powershell title="esempio"
node --test laboratori/21-ambiente-e-arresto/prova.test.mjs
```

Per eseguire la soluzione di riferimento:

```powershell title="esempio"
$env:SOLUZIONE=1; node --test laboratori/21-ambiente-e-arresto/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Un indizio per l'arresto: due segnali ravvicinati devono ottenere la stessa promessa, quindi conviene conservare quella. Un secondo: allo scadere del tempo la sequenza è ancora ferma su un'attesa e potrebbe riprendere dopo l'uscita.

## Domande di verifica

1. Il controllo prima del commit esegue già lint e prove. Perché ripeterli in integrazione continua?

<details><summary>Risposta</summary>

Il primo si può saltare e gira su una macchina che contiene file e pacchetti non dichiarati nel progetto. La seconda parte da un'installazione pulita e può essere resa obbligatoria per unire le modifiche. Il primo serve alla velocità, la seconda alla garanzia.

</details>

2. Il limite interno dell'arresto è di dieci secondi e il gestore ne concede cinque. Che cosa accade a una richiesta che ne impiega sette?

<details><summary>Risposta</summary>

Viene interrotta al quinto secondo, quando il gestore uccide il processo. Il database non viene chiuso dal codice e il ramo del limite interno non entra mai in funzione. Il limite esterno deve superare quello interno, che a sua volta deve superare la durata normale di una richiesta.

</details>

3. Dopo un rilascio alcuni utenti vedono errori 404 su file JavaScript, ma ricaricando la pagina tutto funziona. Qual è la causa probabile?

<details><summary>Risposta</summary>

Hanno una scheda con il documento precedente, che chiede pezzi con i nomi vecchi, eliminati dal rilascio. Ricaricando ricevono il documento nuovo, perché è servito con `no-cache`. Si rimedia lasciando disponibili gli asset precedenti e gestendo nel client il fallimento di un caricamento differito.

</details>

4. Una versione aggiunge una colonna facoltativa, la successiva elimina quella che sostituisce. Fino a quale momento si può tornare indietro senza ripristinare una copia?

<details><summary>Risposta</summary>

Fino alla seconda. L'aggiunta non disturba il codice precedente, purché nomini le colonne che usa e la nuova versione continui a scrivere anche la vecchia. Dopo l'eliminazione i dati non ci sono più, e tornare al codice che li leggeva richiede una copia del database.

</details>

## Limite e passo successivo

Il percorso vale per un servizio su una macchina; le parti su container, proxy e integrazione continua restano da provare dove esistono. Non sono stati affrontati la distribuzione su più macchine, i certificati, né le piattaforme che eseguono il codice a richiesta senza un processo persistente, dove l'arresto e il file locale funzionano secondo altre regole.

Il [modulo 22](22-progetto-finale.md) mette insieme i pezzi del corso in un progetto con requisiti e criteri di verifica.

## Fonti

- [Vite, Env Variables and Modes](https://vite.dev/guide/env-and-mode)
- [Next.js, Environment Variables](https://nextjs.org/docs/app/guides/environment-variables)
- [Next.js, Self-Hosting](https://nextjs.org/docs/app/guides/self-hosting)
- [Git, githooks](https://git-scm.com/docs/githooks)
- [GitHub Actions, Building and testing Node.js](https://docs.github.com/en/actions/tutorials/build-and-test-code/nodejs)
- [GitHub Actions, Workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)
- [npm, npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci)
- [Node.js, Process: signal events](https://nodejs.org/api/process.html#signal-events)
- [Node.js, HTTP: server.close](https://nodejs.org/api/http.html#serverclosecallback)
- [Docker, Building best practices](https://docs.docker.com/build/building/best-practices/)
- [Docker, Dockerfile reference](https://docs.docker.com/reference/dockerfile/)
- [Docker, docker container stop](https://docs.docker.com/reference/cli/docker/container/stop/)
- [PM2, Graceful shutdown](https://pm2.keymetrics.io/docs/usage/signals-clean-restart/)
- [PM2, Cluster mode](https://pm2.keymetrics.io/docs/usage/cluster-mode/)
- [MDN, HTTP caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching)
- [SQLite, PRAGMA user_version](https://www.sqlite.org/pragma.html#pragma_user_version)

[^ci]: In inglese Continuous Integration, abbreviata CI. Consegna e rilascio continui sono Continuous Delivery e Continuous Deployment, che condividono la sigla CD.
