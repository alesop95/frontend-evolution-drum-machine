# Progetto finale, incremento 7: la versione con Next

Apri questa cartella dopo aver provato da solo, come [progetto-riferimento](../progetto-riferimento/README.md). È la tappa 9, senza gli altri sei incrementi, dentro un'applicazione Next: una pagina statica per ogni ritmo di partenza, con la griglia già compilata nell'HTML.

## Come avviare

```powershell
npm install
npm run dev         # http://localhost:3022
npm run prove       # 65 prove, senza browser
npm run build       # controllo dei tipi e cartella out
npm run anteprima   # serve out su http://localhost:4622
node prove/browser/misura.mjs <percorso di chrome-headless-shell.exe> [cartella dist della tappa 9]
```

`out/` contiene soltanto file: `servi.mjs`, quello di `npm run anteprima`, è un server statico di poche righe e un altro va bene uguale. `next start` con questa configurazione non si usa. L'ultimo comando misura la build nel Chromium senza finestra di Playwright; con `SVILUPPO=http://localhost:3022` e `npm run dev` avviato guarda soltanto gli avvisi di hydration, che lì sono scritti per intero.

Versioni installate: Next 16.5.3, React 19.3.1, TypeScript 7.1.2, Vitest 5.1.2 con Vite 8.4.6, usato soltanto dalle prove. TypeScript 7 non offre l'API JavaScript che Next usava: la 16.5 lancia il comando `tsc` del progetto, e la build si ferma sugli errori di tipo come prima. `npm audit` del 27 dicembre 2026: nessuna vulnerabilità nota.

## Che cosa cambia rispetto alla tappa 9

| Parte | Modifica |
|---|---|
| `app/` | Nuova. `[ritmo]/page.tsx` genera le tre pagine, `page.tsx` è l'indice, `not-found.tsx` il 404, `Collegamenti.tsx` porta da un ritmo all'altro, `ritmi.ts` ricava gli indirizzi dai nomi dei modelli |
| `src/ui/Macchina.tsx` | Nuovo, l'unico file con `'use client'`. Crea il motore e lo passa ad `App` |
| `src/ui/App.tsx` | Testata e `<main>` passano alla pagina server. Il brano salvato si legge in un effetto di layout, e si salva soltanto dopo una modifica |
| `src/ganci/useRiproduzione.ts` | Terzo argomento di `useSyncExternalStore`: `false` e `-1`, il motore fermo |
| `src/dominio/archivio.ts` | `caricaBrano` e `salvaBrano` ricevono il ritmo, che entra nella chiave. Ciò che l'archivio rifiuta resta in memoria fino alla chiusura del documento |
| `src/dominio/storia.ts` | Un'azione in più, `apri`: ricomincia la storia da un brano, senza nulla da annullare |
| Invariati | Il resto del dominio, tutto `audio/`, i fogli di stile, gli altri componenti |

Delle prove della tappa 9 restano tutte e cinquanta. In `interfaccia.test.tsx` cambiano tre righe, perché `App` e `caricaBrano` ricevono il ritmo; `stile.test.ts` ne ha una in più sul contrasto dei collegamenti. Le nuove sono in `pagine.test.tsx` e `idratazione.test.tsx`.

## Esito del criterio

Misure del 27 dicembre 2026, Windows 11, Node 26, Chromium senza finestra 1260 con audio muto, sulla build servita da `servi.mjs`: ventidue controlli riusciti su ventidue.

### Senza JavaScript

Le tre pagine mostrano titolo, 96 passi visibili e la sequenza uguale al modello, senza scaricare script. Il nome del ritmo si legge nel titolo della scheda e, come voce corrente, nell'elenco delle pagine: la testata è quella della tappa 9 e non cambia.

### Pagine statiche

`next build` segna `/quattro-quarti`, `/boom-bap` e `/clave-3-2` con `●`, HTML generato con `generateStaticParams`, e l'indice con `○`.

### Hydration

Nessun avviso in console aprendo ogni pagina con l'archivio vuoto e con un brano diverso salvato sotto quel ritmo, sia nella build sia nel server di sviluppo. Dopo l'hydration compare il brano salvato, e l'archivio resta identico byte per byte.

### Navigazione

Da Boom bap che suona a Clave 3-2: la pagina nuova è ferma, nei 500 ms dopo l'arrivo non parte nessun colpo, e premendo Avvia si riusa lo stesso contesto audio, uno solo dopo due pagine suonate. Con Indietro la prima pagina ritrova la modifica fatta. La regione che Next riserva ai lettori di schermo annuncia «Clave 3-2 - Drum machine».

### Indirizzo inesistente

`/samba/` risponde 404, con la pagina che elenca i ritmi. Lo stato lo dà il server che ospita i file, qui `servi.mjs`: l'esportazione gli consegna `404.html`. Con `npm run dev` lo stato è 500 finché non si è aperta la pagina di un ritmo, poi 404: è un comportamento di Next in sviluppo con l'esportazione statica.

### Aspetto

Dalla testata alla fine del piede, zero pixel diversi dalla build della tappa 9 con lo stesso brano, per i tre ritmi, a 1200 e a 390 pixel di larghezza. Sotto si aggiunge l'elenco delle pagine, con stili che c'erano già.

### Il peso

Byte compressi con gzip di ciò che il browser scarica davvero, stesso server e cache spenta per tutte, kB da 1000 byte:

| Pagina | JavaScript | HTML | CSS |
|---|---|---|---|
| Tappa 9 | 72,73 | 0,33 | 2,53 |
| Un ritmo | 145,87 | 3,93 | 2,53 |
| Indice, macchina solo anticipata | 149,22 | 1,80 | 2,53 |

Vite dichiara 73,53 kB per lo stesso file della tappa 9: comprime con un'altra libreria. Per confrontare serve un solo metodo.

Il JavaScript raddoppia. L'indice lo spiega: non mostra la drum machine e scarica 149,22 kB, di cui solo 8,5 sono la macchina, anticipata per i collegamenti. Gli altri 140 li porta Next. Il file più grande, 72,3 kB, contiene React DOM; il secondo, 47,8, il router di Next; il resto è avvio e caricamento. La macchina intera, cioè motore, dominio e componenti, sta in un file di 8,5 kB. I componenti server hanno tolto dal browser la testata e l'elenco delle pagine, poche righe: qui quasi tutto è interattivo.

In cambio l'HTML contiene il ritmo, leggibile prima degli script e senza di essi. Il ritmo vi compare due volte, come markup e come dati per l'hydration. Quando l'elenco delle pagine entra nello schermo, Next ne anticipa i dati: dall'indice 4,58 kB per tre ritmi. Quanto prima appaia la griglia non è stato misurato.

## Prove viste fallire

Con la tappa 9 copiata così com'è, nove prove rosse: `Missing getServerSnapshot, which is required for server-rendered content`. Aggiunto il terzo argomento e letto il brano nel primo render, tre: `Hydration failed because the server rendered text didn't match the client`, con 88 bpm nell'HTML e 104 nel browser, e due scritture in archivio alla sola apertura.

Guasti introdotti apposta, tutti scoperti:

| Guasto | Chi lo scopre |
|---|---|
| Si salva anche senza modifiche | quattro prove |
| Il brano salvato entra con `brano/carica` invece di `apri` | la prova su Annulla |
| Una chiave sola per tutti i ritmi | due prove |
| Tornare all'inizio con Annulla non si salva | due prove |
| Terzo argomento tolto a un gancio | nove prove |
| `dynamicParams` a `true` | la prova sugli indirizzi |
| `ferma` o `aggiorna` tolti dagli effetti | una prova ciascuno; per `ferma` si interrompe anche `misura.mjs` |
| Terzo argomento con un valore sbagliato | tre prove sull'HTML |
| Brano letto durante il render | nel browser, errore 418 di React su tutte e tre le pagine |
| Un motore per pagina | nel browser, due contesti audio |
| Brano letto in `useEffect` invece che in un effetto di layout | la prova sul primo tocco |
| Brano riaperto con le stesse tracce | la prova sui cursori mossi prima dell'hydration |
| Ripiego in memoria tolto, o mai svuotato | la prova sull'archivio pieno e vietato |
| Colore dei collegamenti troppo scuro | la prova sul contrasto, 2,29 invece di 4,5 |

## Che cosa ha trovato la revisione

La prima stesura superava tutti i suoi controlli. Una revisione indipendente ha trovato nove difetti, corretti dopo averli visti in una prova rossa o in esecuzione.

- I dati anticipati finivano nel posto sbagliato, solo su Windows. Il controllo sulla console guardava i ritmi e la navigazione, non l'indice.
- Il peso anticipato riportato qui, 6,22 kB, era in gran parte la pagina 404 scaricata tre volte.
- Un cursore mosso prima dell'hydration restava dov'era, mentre brano e suono usavano un altro valore: React non riscrive il `value` di un campo che prende in consegna.
- Con l'archivio pieno o vietato le modifiche sparivano al primo collegamento. Nella tappa 9 restavano in memoria, perché non c'era un'altra pagina.
- Il primo tocco, se cadeva fra l'hydration e la lettura del brano salvato, andava perso.
- Nessuna prova guardava lo stato del motore nell'HTML: un terzo argomento sbagliato passava inosservato.
- Un indirizzo malformato, come `/100%`, fermava `servi.mjs`.
- Se il browser terminava da solo, `misura.mjs` restava in attesa per sempre.
- Questo README diceva che un indirizzo inesistente risponde 404 anche in sviluppo: appena avviato, risponde 500.

## Decisioni discutibili

- Ogni pagina ha il proprio brano salvato. Aprirne una non tocca niente, modificarla tocca soltanto lei, e un collegamento porta sempre al ritmo che nomina, o alla tua versione di quello. Scartato il brano unico della tappa 9: caricato dovunque, le tre pagine mostrerebbero la stessa sequenza; caricato da nessuna parte, la prima modifica lo cancellerebbe.
- Il brano riaperto non si può annullare, come nella tappa 9. Con `brano/carica` il bottone Annulla sarebbe acceso appena aperta la pagina, e premerlo sostituirebbe il brano salvato. Per tornare al ritmo di partenza c'è il bottone con il suo nome.
- "Modificato" si ricava dalla storia, che ha un passato o un futuro. Scartato un ref che salta il primo effetto: in StrictMode gli effetti girano due volte e il secondo salverebbe.
- Il motore è uno per tutta la visita, creato nel modulo. Scartato uno per pagina con un metodo per chiudere il contesto: più codice, e un `AudioContext` nuovo a ogni cambio di ritmo. Il modulo viene eseguito anche durante la build, dove il motore resta fermo.
- `output: 'export'` invece di `next start`. Le pagine non dipendono dalla richiesta, e senza un server non c'è un server da aggiornare. Si rinuncia a rigenerazione, funzioni server e immagini ottimizzate, che qui non servono.
- L'indice `/` è una pagina a sé. Mostrarvi Quattro quarti darebbe due indirizzi allo stesso contenuto.
- I bottoni dei ritmi restano accanto ai collegamenti, con un effetto diverso: il bottone copia un ritmo nella pagina aperta, il collegamento va all'altra pagina. Toglierli avrebbe cambiato la macchina.
- `ripara-esportazione.mjs` gira dopo `next build`. Su Windows Next 16.5.3 esporta i dati anticipati in una cartella, `__next.$d$ritmo/__PAGE__.txt`, mentre il router li chiede come `__next.$d$ritmo.__PAGE__.txt`: tre 404 in console, nessun anticipo e un annuncio sbagliato dopo ogni collegamento. Il passo rinomina i file, e dove i nomi sono già giusti non fa nulla. Scartato spegnere l'anticipo: nasconderebbe l'errore e rallenterebbe la navigazione.
- `next.config.ts` spegne telemetria e avvisi di aggiornamento. Con le connessioni intercettate, la build e un avvio dello sviluppo non cercano nessun indirizzo esterno; senza quelle righe la build cercava `telemetry.nextjs.org` e `registry.npmjs.org`.

## Limiti

- Chi ha un brano salvato vede per un istante il ritmo di partenza, poi il suo: l'HTML è uguale per tutti.
- Senza JavaScript i bottoni si vedono e non fanno nulla, e la pagina non lo dice.
- Dopo un collegamento il focus torna all'inizio del documento, come con una pagina nuova. Se si preme prima che Next ne abbia anticipato i dati, l'annuncio dice «DRUM MACHINE» invece del nome del ritmo: il titolo arriva dopo.
- Gli indirizzi degli script partono da `/`: per pubblicare in una sottocartella serve `basePath`.
- Due schede sullo stesso ritmo si sovrascrivono a vicenda, come nella tappa 9.
- Cambiare il nome di un modello ne cambia l'indirizzo e lascia orfano il brano salvato.

Non verificati: l'ascolto, Firefox e Safari, uno schermo tattile, un lettore di schermo, un servizio di hosting vero, i tempi di caricamento su una rete lenta.

## Autovalutazione

| Aspetto | Voto | Prova |
|---|---|---|
| Criterio | 2 | È quello del modulo 22, e `misura.mjs` lo controlla |
| Confini | 2 | Un solo `'use client'`; `audio/` è invariato e il dominio gira anche durante la build |
| Stati impossibili | 1 | L'archivio è `unknown` e passa da `leggiBrano`, ma il ritmo è una stringa qualunque: fuori elenco lo ferma `notFound`, non il tipo |
| Prove | 2 | La tabella dei guasti |
| Tempo | 1 | Motore e pianificatore della tappa 9, con le loro prove; sotto blocco perde colpi come lei |
| Accessibilità | 1 | Tastiera della tappa 9, contrasto dei collegamenti calcolato, 390 pixel guardati; il focus si perde cambiando pagina e manca un lettore di schermo |
| Costo | 2 | Peso misurato allo stesso modo prima e dopo; i render li contano le due prove sull'avanzamento in `interfaccia.test.tsx` |
| Decisioni | 2 | L'elenco qui sopra |

Totale 13 su 16, nessuno zero.
