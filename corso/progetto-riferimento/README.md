# Progetto finale, implementazione di riferimento

Apri questa cartella dopo aver provato da solo. Il modulo 22 chiede di scegliere e motivare: leggere prima una soluzione toglie proprio quella parte. Qui trovi una strada possibile, non quella giusta.

È la tappa 9 con sei incrementi del modulo 22, da 1 a 6. Nessuna dipendenza in più. `pianificatore.ts` cambia soltanto per l'incremento 2, che lo prevede.

Le 49 prove che la tappa 9 aveva quando è nata questa cartella ci sono tutte, ma non sono più identiche: l'incremento 2 cambia il tipo `Brano`, il cursore e l'istantanea del motore, e 27 righe in quattro file si sono dovute adattare. In `riduttore.test.ts` e `interfaccia.test.tsx` si legge `pattern.A` dove c'era `tracce`; in `interfaccia.test.tsx`, `motore.test.ts` e `pianificatore.test.ts` compare anche `posizione`, e `Griglia` riceve due proprietà in più. `stile.test.ts` è invariato. Fino all'incremento 5 passavano senza modifiche. La cinquantesima, aggiunta poi alla tappa 9 sul focus di `Annulla` e `Ripeti`, qui ha l'equivalente in `gesto.test.tsx`.

## Come avviare

```powershell
npm install
npm run dev      # http://localhost:5181
npm run prove    # 207 prove, senza browser
npm run build
node prove/browser/misura.mjs <percorso di chrome-headless-shell.exe> [cartella dist della tappa 9]
```

L'ultimo comando misura su `dist` i criteri che vogliono un browser vero: servono la build e il Chromium senza finestra di Playwright. Lascia due file WAV nella cartella temporanea. Con la variabile d'ambiente `SOLO`, per esempio `2,5`, misura soltanto quegli incrementi.

## Che cosa contiene

| Incremento | File nuovi | File modificati |
|---|---|---|
| 1. Chiudere il gesto | | `dominio/storia.ts`, `ui/Trasporto.tsx`, `ui/RigaTraccia.tsx`, `ui/Griglia.tsx` (solo il tipo di `invia`) |
| 2. Pattern concatenati | `ui/Sequenza.tsx` | `dominio/` tranne `indirizzo.ts` e `ingressi.ts`, `audio/pianificatore.ts`, `audio/motore.ts`, `audio/esporta.ts`, `audio/quantizza.ts`, `ganci/useRiproduzione.ts`, `ui/App.tsx`, `ui/Griglia.tsx`, `ui/Suona.tsx`, due testi in `ui/Esporta.tsx` e `ui/Modelli.tsx` |
| 3. Ritmo in un indirizzo | `dominio/codifica.ts`, `dominio/indirizzo.ts`, `ui/Condividi.tsx` | `ui/App.tsx`, `main.tsx` |
| 4. Esportazione WAV | `audio/wav.ts`, `audio/esporta.ts`, `ui/Esporta.tsx` | `ui/App.tsx` |
| 5. Tastiera e MIDI | `dominio/ingressi.ts`, `audio/quantizza.ts`, `ganci/useTastiera.ts`, `ganci/useMidi.ts`, `ui/Suona.tsx` | `dominio/tipi.ts`, `dominio/riduttore.ts`, `audio/motore.ts` (`passoVicino`), `ui/App.tsx` |
| 6. AudioWorklet | `audio/cassa.ts`, `audio/processore.ts` | `audio/motore.ts`, `audio/sintesi.ts` (legge i numeri della cassa) |

In più poche regole in `stile/app.css` per i comandi del piede e la porta in `vite.config.ts`. Il processore dell'incremento 6 non cambia di una riga con i pattern: chiama il pianificatore e ne inoltra i passi. Le prove nuove sono `gesto`, `codifica`, `indirizzo`, `esporta`, `worklet`, `quantizza`, `ingressi`, `suona`, `pattern`, `sequenza` e `bottoni-esporta` in `prove/`.

L'aspetto della macchina non cambia: con un archivio vuoto, dalla testata all'oscilloscopio, le schermate prima e dopo gli incrementi 5 e 2 sono identiche byte per byte, a 1200 e a 390 pixel di larghezza.

## Esito dei criteri

Misure del 24 e, per gli incrementi 2 e 5, del 25 dicembre 2026, Windows 11, Node 26, Chromium headless di Playwright 1260 con audio muto. Le misure degli incrementi 1, 4 e 6 sono state ripetute dopo il cambio di tipo, con gli stessi esiti; quelle di 2, 4 e 5 anche dopo la revisione descritta più sotto. "Mutazione" è il guasto introdotto apposta e scoperto da una prova.

### 1. Chiudere il gesto

Raggiunto. Con eventi del mouse veri, il secondo rilascio fuori dal cursore: tempo 120, 146, 178, poi Annulla dà 146 e 120; volume della cassa 0,9, 0,63, 0,89, poi 0,63 e 0,9. Rosso iniziale: `expected '120' to be '130'`. Mutazione: tolto `onPointerUp`, falliscono due prove in `Trasporto` e una in `RigaTraccia`.

Il browser ha trovato un difetto che le prove in jsdom non vedevano. Premendo sul volume mentre il focus è sul tempo, Chromium cambia il valore del volume prima che il tempo perda il focus: un `gesto/fine` generico, partito da quel `blur`, spezzava in due il gesto appena cominciato. Per questo qui l'azione dice quale gesto chiudere.

`Annulla` e `Ripeti` usano `aria-disabled`. Con `disabled`, premendo Invio su `Annulla` con una voce sola, il bottone si spegneva e il focus cadeva su `body`: visto nel browser sulla versione precedente, ora il focus resta. In jsdom non si vede, quindi la prova guarda l'attributo.

### 2. Pattern concatenati

Raggiunto. Con A di sola cassa e B di solo rullante a 120 bpm, il pianificatore dà sedici passi di cassa e sedici di rullante in quattro secondi, con risvegli ogni 25 ms e con risvegli irregolari fra 5 e 115 ms. Nel browser l'uscita registrata per sei secondi contiene 16 casse, 16 rullanti e 16 casse, sia col worklet sia col ritorno al timer, tre volte su tre. Il WAV di A B dura 4 s, 384.044 byte, con lo stesso contenuto; con la coda 4,4 s.

Un brano salvato prima dei pattern si apre come sequenza di un solo pattern, e la copia vecchia resta dov'era. Gli indirizzi della versione 1 si leggono ancora: la prova usa tre codici prodotti dalla versione precedente. Con più pattern l'indirizzo passa alla versione 2, 176 caratteri. La sequenza non può restare vuota, nel tipo e nel riduttore, e `Annulla` riporta un pattern tolto. La testina compare solo mentre si sente il pattern mostrato.

Prima del codice le due suite nuove non si caricavano, perché i tipi mancavano: a dire che misurano qualcosa sono le mutazioni. Fanno fallire almeno una prova la posizione che non avanza, il cursore oltre una sequenza accorciata, l'esportazione di un solo pattern, le modifiche sempre in A, la migrazione tolta, l'archivio vecchio non letto, la sequenza svuotabile, la testina su qualunque pattern, il focus perso togliendo l'ultimo elemento, l'indirizzo sempre in versione 2, `Annulla` che non mostra il pattern che cambia, la quantizzazione che non cambia posizione.

### 3. Ritmo in un indirizzo

Raggiunto: 46 caratteri con un solo pattern. I tre modelli e tutti i valori che i cursori possono produrre tornano identici; mille brani generati con un seme fisso tornano uguali, con al più 0,005 di differenza su swing e volumi. Vengono rifiutati i troncamenti a qualunque lunghezza, i caratteri estranei, le versioni ignote, il valore 3 e i numeri fuori scala, e la pagina dice perché. Il brano salvato non si tocca finché il ritmo aperto non viene modificato, e Annulla riporta al proprio. Mutazioni: spostamento dei bit sbagliato, cinque prove rosse; tolto il confronto col codice riscritto, tre; tolta la guardia sul salvataggio, due.

### 4. Esportazione WAV

Raggiunto. Un giro a 120 bpm dura 2 s e occupa 192.044 byte; con la coda 2,4 s. Durata e frequenza lette anche dal modulo `wave` di Python e dalle proprietà audio di Windows: mono, 16 bit, 48.000 Hz. Con la sola cassa i quattro attacchi cadono fra 0,10 e 0,31 ms dagli istanti previsti (soglia: 1% del picco). Fra l'ultimo e il primo campione del ciclo non c'è stacco misurabile. Mutazioni: tolto il limite a 1, il campione cambia segno e la prova fallisce; ritardo del compressore a zero, gli attacchi arrivano a 6,1-6,3 ms.

L'orizzonte sta mezzo passo prima della fine del brano. Con l'orizzonte esatto, a 47 tempi interi su 141 la somma delle durate resta un soffio sotto e il pianificatore restituisce un diciassettesimo passo.

### 5. Tastiera e MIDI

Raggiunto, con il MIDI provato su un dispositivo finto. La quantizzazione è una funzione pura: provata sul confine esatto fra due passi, prima del passo 0, con lo swing, e contro il passo più vicino fra quelli del pianificatore a quattro tempi e quattro swing. Nel browser sette colpi, dati fino a 90 ms dopo che la testina si è accesa, finiscono tutti nel passo atteso. La testina e i colpi arrivano a ciò che si sente per due strade diverse, `outputLatency` e `getOutputTimestamp()`: fra le due ho misurato al più 11,8 ms, con 48 ms di latenza dichiarata e un confine a 62,5.

Con tasti veri: D dà un colpo, venti ripetizioni automatiche nessuno, Ctrl+D nessuno, e in un campo di testo la lettera si scrive senza suonare. Il permesso MIDI negato e quello concesso senza dispositivi sono quelli veri di Chromium, impostati dallo script. Le note, il collegamento a caldo e lo scollegamento vengono invece da un oggetto finto messo al posto di `requestMIDIAccess`.

Rosso iniziale: 15 prove dell'interfaccia, per esempio `expected "vi.fn()" to be called 1 times, but got 0 times`. Mutazioni, tutte scoperte: confine sulla griglia dritta, passo 0 riportato al 15, latenza ignorata, `repeat`, modificatori e campi di testo non rispettati, velocità 0 accettata, gestore MIDI riassegnato a ogni `statechange`, porte non chiuse, accento abbassato da un colpo leggero.

### 6. AudioWorklet

Raggiunto per la cassa, l'unica voce calcolata nel processore. Cassa su tutti i sedici passi a 120 bpm, thread principale bloccato per 500 ms, uscita registrata da un secondo worklet:

| Caso | Colpi persi | Distanza massima fra due colpi |
|---|---|---|
| Con il worklet | 0 | 125 ms |
| Worklet vietato, ritorno al timer | 3 | 500 ms |
| Tappa 9 | 3, 3 e 4 | 500, 500 e 625 ms |

La cassa calcolata e quella a nodi differiscono al più di 0,0013 su un picco di 0,87. Il processore si carica in sviluppo e nella build servita da una sottocartella. Mutazioni: quattro voci invece di otto, pianificazione a ogni blocco, annunci scaduti suonati lo stesso, errore di caricamento non gestito; ognuna fa fallire una prova.

Il peso del JavaScript, compresso e misurato da Vite, passa da 73,46 kB della tappa 9 a 75,67 con gli incrementi 1, 3, 4 e 6, a 77,31 con il 5, a 78,53 con il 2 e a 78,65 dopo le correzioni della revisione. Il processore, 1,67 kB non compressi, si scarica al primo Avvia.

## Che cosa ha trovato la revisione

Le 186 prove di partenza erano verdi e tre revisori, uno per area, hanno trovato lo stesso sei difetti nel codice. Ognuno ha ora la sua prova, rossa prima della correzione.

- `Annulla` decideva quale pattern mostrare confrontando i riferimenti. In un brano riletto dall'archivio anche due pattern vuoti sono oggetti diversi, quindi la griglia restava su quello sbagliato. Ora confronta il contenuto.
- Aperti due ritmi condivisi uno dopo l'altro, `Annulla` tornava al primo e la barra del browser descriveva ancora il secondo.
- `passoVicino` ricostruiva la griglia con il tempo, lo swing e la sequenza del momento. Dopo un cambio in corsa, i passi già programmati suonano ancora com'erano e il colpo registrato finiva nel passo sbagliato. Ora il motore ricorda gli ultimi sedici passi annunciati.
- Un pattern accodato fra l'ultimo passo e il giro nuovo saltava un giro, perché il ritorno alla prima posizione era già deciso.
- Una porta MIDI staccata esce da `accesso.inputs`, ma conserva il gestore: dopo `Scollega MIDI` e un nuovo collegamento tornava a suonare. Dedotto dai sorgenti di Chromium e provato con un accesso finto.
- I bottoni di esportazione usavano `disabled` e perdevano il focus, come `Annulla` prima della correzione.

Altre undici segnalazioni riguardavano guasti che nessuna prova avrebbe scoperto, per esempio il volume scritto sempre in A o il nodo della cassa mai collegato. Una suite verde dice che cosa si è pensato di provare.

## Decisioni discutibili

- Quattro pattern che esistono sempre, A B C D, anche vuoti. Una sequenza non può così nominare un pattern che manca, e non servono azioni per crearli e cancellarli. Scartato un elenco libero: darebbe più di quattro pattern in cambio di riferimenti da tenere validi.
- Volume e silenziamento appartengono alla traccia dentro il pattern. Il piatto può tacere in A e suonare in B, e `Griglia` riceve lo stesso tipo di prima. Scartato un volume unico per traccia: più vicino a un mixer, ma obbliga a dividere `Traccia` in due. Il prezzo è regolare il volume in ogni pattern.
- Il pattern mostrato sta nella storia e non nel brano: guardarne un altro non si salva, non si condivide e non si annulla. Scartato anche un campo `pattern` in ogni azione, che avrebbe toccato ogni componente. `riduci` lo riceve come terzo argomento, A se manca: è comodo per le prove, e l'unica chiamata dell'applicazione ha la sua mutazione.
- `Annulla` e `Ripeti` passano al pattern che cambia, se non è quello mostrato. L'alternativa era cambiare qualcosa che non si vede.
- `Svuota tutto` svuota il pattern mostrato. Svuotare anche gli altri toglierebbe dati che in quel momento non si vedono.
- La sequenza si modifica accodando e togliendo. Scartato lo spostamento: per il criterio non serve.
- Un brano con il solo pattern A si scrive ancora nella versione 1 dell'indirizzo: resta di 46 caratteri e lo aprono anche le pagine vecchie. La versione 2 ha lunghezza fissa; saltare i pattern vuoti la accorcerebbe, con un formato più complicato.
- Il brano nuovo si salva sotto una chiave nuova e quella vecchia non si tocca. Riusarla avrebbe fatto perdere il brano a una pagina rimasta alla versione prima.
- La registrazione va nel pattern che si sente, non in quello mostrato, e ogni colpo è una voce da annullare: si toglie l'ultimo sbagliato e si tiene il resto. Scartata una voce unica per tutta la registrazione.
- Un colpo registrato non spegne e non abbassa un accento. Dalla tastiera i colpi sono normali; dal MIDI diventano accenti da velocità 100 in su, soglia scelta e non misurata.
- I tasti sono lettere e non posizioni: ciò che la pagina scrive è ciò che si preme, ma su una tastiera francese non sono in fila. Si possono spegnere, come chiedono le WCAG per le scorciatoie di un solo carattere.
- Da tastiera il gesto finisce con il focus, quindi dieci frecce valgono una voce. Scartato `onKeyUp`: riempirebbe la storia di passi da 1 bpm.
- Swing e volumi in centesimi e non in 255esimi. La precisione è minore, ma ciò che nasce dall'interfaccia torna esatto.
- Nessun codice di controllo. Un carattere scambiato con un altro valido può dare un ritmo diverso senza errore. Scartato perché allungherebbe l'indirizzo per un guasto raro: chi copia male di solito tronca.
- Due bottoni per esportare. Il ciclo si ottiene rendendo due giri e tenendo il secondo, che comincia con le code del primo. Scartata una scelta unica: tagliare produce un clic, allungare impedisce la ripetizione.
- Il grafo comune è riscritto in `esporta.ts`, due nodi, per non toccare il motore. Se il compressore avesse impostazioni proprie converrebbe una funzione condivisa.
- Pianifica solo il processore, che annuncia al thread principale le altre cinque voci. Scartati due pianificatori, uno per thread: al primo cambio di tempo le griglie si separerebbero.
- `MotoreAudio` sceglie fra worklet e timer al suo interno. Scartata una seconda classe: avrebbe ripetuto avvio, arresto e testina, e la classe ha campi privati, quindi TypeScript non accetterebbe l'altra al suo posto.
- I messaggi fra motore e processore hanno un tipo ma nessuna convalida. Il modulo li considera `unknown`; qui i due lati escono dalla stessa build. È l'eccezione più debole dell'elenco.

## Limiti

- Durante un blocco le altre cinque voci saltano ancora. Portarle nel processore vuol dire riscrivere rumore e filtri campione per campione.
- Nessun dispositivo MIDI vero è stato collegato. La corrispondenza fra note e voci segue il General MIDI e non è configurabile.
- Quale pattern si sta modificando si legge solo nel piede: la testata e la griglia restano quelle della tappa 0. Un lettore di schermo lo trova anche nel nome della griglia.
- Togliere dalla sequenza una posizione già suonata, mentre suona, sposta le successive: il pattern in ascolto può cambiare a metà battuta. La griglia del tempo resta giusta.
- Il suono di un tasto esce con la latenza dell'uscita. Il passo scritto ne tiene conto, l'orecchio la sente.
- Sotto 62,5 bpm, valore calcolato col worklet e senza latenza, un colpo in anticipo può essere scritto prima che il suo passo sia pianificato: lo si sente due volte.
- Se il worklet non si carica si torna al timer senza avvisare. Un processore non compilato dalla build passerebbe quindi inosservato: lo scopre solo `misura.mjs`.
- L'ascolto non è stato fatto: le misure dicono che i campioni sono quelli attesi, non che il suono piaccia. Nel browser senza finestra gli appunti sono vietati: lì è stato visto il ripiego sulla barra, la copia riuscita è provata solo con appunti finti. Mancano anche Firefox, Safari, uno schermo tattile e un lettore di schermo.
- In `misura.mjs` il controllo «A B dal vivo» è fallito due volte il 27 dicembre 2026. La prima era un difetto della misura: il registratore a volte dà due blocchi con lo stesso tempo, e il secondo copriva il primo lasciando un vuoto. Dopo la correzione nove corse su nove sono riuscite, otto col processore occupato. La seconda volta mancavano due colpi di rullante, e nessuna corsa successiva l'ha ripetuto: la causa non è nota.
- Per 3, 4 e 6 non tutte le prove sono state scritte prima del codice: per quelle fa fede la mutazione.

## Che cosa manca

L'incremento 7, la versione con Next, sta in [progetto-next](../progetto-next/README.md) e parte dalla tappa 9, senza questi sei. Chi lo aggiunge qui deve dare un'istantanea per il server anche ai ganci di `useRiproduzione.ts`, e leggere `navigator` in `useMidi.ts` dopo l'hydration.
