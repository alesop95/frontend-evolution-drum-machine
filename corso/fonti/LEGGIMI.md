# Materiale esterno

Gli appunti e i collegamenti raccolti dal proprietario del corso restano nella sua cartella e non vengono copiati qui. Nel progetto entrano solo le rielaborazioni, scritte nei moduli, e questa tabella, che indica ogni fonte con il suo titolo.

Una fonte non entra da sola nel corso: per ognuna si annota nella tabella che cosa copre, in quale modulo serve e che cosa contraddice. Un'affermazione passa in un modulo dopo essere stata verificata sul codice o sulla documentazione ufficiale, e il modulo la cita in `## Fonti`. I testi altrui si riassumono e si citano, non si ricopiano.

| Fonte | Che cosa copre | Moduli toccati | Esito del confronto |
|---|---|---|---|
| Classic frontend, sviluppo di una drum machine web | Il documento originale del corso: HTML e CSS, DOM, stato e render, Web Audio, tastiera, canvas, MIDI | 01, 02, 03 | Consultato con ricerche mirate, non letto per intero. Integrati: segnali di controllo, registrazioni, ripetizione dei tasti, tempo nelle animazioni. Corretti: priorità assoluta dell'id, `i = i++ % 16`, ritardi sotto il millisecondo, oscillatore collegato anche all'uscita, tremolo chiamato vibrato. Per il modulo 04 nessuna aggiunta: il documento stesso rimanda la precisione a una libreria. Restano fuori MIDI e fisica sul canvas |
| Async and await in Javascript | Collegamento a un post social | 02 | Non letto: sito escluso |
| Le promise in Node.js | Una riga di promemoria, senza spiegazione | 02 | Nessun contenuto da integrare |
| 6 JS concepts make React feel easy | Collegamento a un post social | 05, 09 | Non letto: sito escluso |
| React Study Hub | Catalogo di risorse; nel testo estratto c'è per intero solo il capitolo sui componenti | 09 | Usato come indice. Nessuna contraddizione sul capitolo leggibile |
| Gli hook in React | Che cosa fa `useState`, dal cambio di stato al DOM | 09, 10 | Descrive bene il percorso. "Differenze minime" è impreciso, il modulo 09 lo spiegava già. Il confronto con il ciclo di vita delle classi è diventato un errore frequente nel 10 |
| React as a function | React come funzione che descrive l'interfaccia | 09 | Coerente con `ui = f(stato)`. JSX non restituisce HTML ma elementi, e l'insieme minimo di differenze non è garantito: già trattati |
| Making sense of key prop in React (inside-react) | Identità, chiavi e perdita dello stato | 09 | Letto. Integrato il caso delle chiavi duplicate, provato in jsdom |
| How does React Fiber render your UI (inside-react) | Fiber, priorità, render a intervalli, commit | 09 | Letto. Dettagli interni non documentati ufficialmente: non integrati |
| React rendering behavior (blog.isquaredsoftware.com), da Risorse | Render ricorsivo, elementi riusati, contesto, raggruppamento | 09 | Letto. Integrato il riuso di `children`, provato in jsdom |
| Risorse | Elenco di collegamenti e principi del "pensiero React" | 09, 10 | Stato minimo già presente. La logica che tocca il DOM non va tutta in `useEffect`: vedi modulo 10 |
| React: You Might Not Need an Effect | Quando un effetto è superfluo | 10 | Già fra le fonti del modulo |
| React hydration and VDOM | Collegamento a una discussione | 11 | Non letto: sito escluso |
| React.js vs Next.js in a nutshell | Collegamento a un post social | 12 | Non letto: sito escluso |
| Next.js vs React+Vite, SEO | Indicizzazione e HTML già pieno | 11 | Corretta l'idea che senza SSR il motore di ricerca veda una pagina vuota, con la documentazione di Google |
| Difference between SPA and MPA applications in Next.js | Navigazione e rendering nel Pages Router | 12, 18 | Contraddetto: una pagina statica o resa sul server non implica il ricaricamento a ogni navigazione. Integrato nel 12 |
| Il concetto di SPA e gestione sotto-rotte | History API, router, ripiego sul server, dimensione del pacchetto | 11, 18 | Coerente. `pushState` non emette eventi: è il router a doversi avvisare. Rilevante per il 18, non modificato qui |
| Astro vs Next.js | Isole, JavaScript spedito, rendering | 13 | Letto e verificato sulla documentazione di Astro. Integrato un confronto breve |
| There's no network tab for server-side Next.js | Collegamento a una discussione; usato solo il titolo | 13 | Non letto: sito escluso. Il problema è trattato con la documentazione di Next.js |
| L'approccio full-stack moderno | React, Next.js, Flask, ambiente di sviluppo | 09, 13 | Lette solo le parti su React, rendering e App Router. Contraddetto: `'use client'` non significa "solo nel browser", già spiegato nel 13. Chiavi prese dal nome: errore frequente nel 09 |
| Perché TanStack Query | Cache, scadenza, invalidazione | 19 | Integrato. Il pacchetto `react-query` citato altrove è il nome vecchio |
| TanStack e Next.js in una full-stack | Dove leggere i dati, sul server o nel client | 19 | Corretto: con `staleTime` a 0 si rilegge a ogni montaggio, quindi la richiesta non parte "una sola volta" |
| Il concetto di reverse proxy | Proxy di sviluppo e di produzione, CORS | 19, 21 | Corretto: il blocco viene dalla politica della stessa origine, CORS è il permesso. `changeOrigin: true` in sviluppo farebbe rifiutare le scritture della tappa 10 |
| Dal commit al deploy, quality gate, obiettivo | Controlli prima del commit, artefatti, rilascio e ritorno indietro | 21 | Integrati. Precisato che lo stesso artefatto in ogni ambiente non vale se contiene variabili pubbliche; i 60 secondi per tornare indietro sono una scelta, non una definizione |
| Self-hosting di Next.js, Coolify | Processo, contenitore, proxy | 21 | Integrati i concetti. Nessuna configurazione è stata eseguita, e il modulo lo dichiara |
| Timeout ed env in Next.js | Variabili d'ambiente e limiti di tempo | 21 | Corretto l'ordine dei file `.env`: mancavano la precedenza di `process.env` e l'eccezione per `test` |
| Compilazione TypeScript dalla radice | Struttura di un progetto con client e server | 21 | Aggiornato: Node oggi esegue i file `.ts` togliendo i tipi |
| Zod, schema utente e modulo di registrazione | Validazione condivisa | 20 | Integrati. `z.string().email()` è deprecato in Zod 4; tipo e schema non divergono solo se il tipo è derivato dallo schema |
| CVE-2025-66478, CVE-2025-59471, CVE-2026-23864 | Vulnerabilità di React e Next.js | 20 | Superati: le versioni indicate come sicure sono colpite da avvisi successivi. Il modulo riporta la tabella aggiornata |
| How to think about security in Next.js | Confine fra server e client | 20 | Letto e coerente |
| OOP and main concepts | Incapsulamento, ereditarietà, polimorfismo, astrazione | 05, 15 | Integrato nel 15 sul codice vero. Precisato: in JavaScript il polimorfismo non richiede una classe madre |
| In Vite non sono richiesti loader | Fogli di stile importati da JavaScript | 08 | Integrato dopo aver provato l'errore di Webpack 5.107.2 senza loader |
