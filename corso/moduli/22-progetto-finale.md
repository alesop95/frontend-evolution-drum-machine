---
titolo: Progetto finale
parte: V Dal client al sistema
tappa: 9 e 10
durata: 900
prerequisiti: [4, 11, 14, 15, 16, 17, 18, 19, 20, 21]
covers-paths:
  - step9_react_vite_ts/src/dominio/storia.ts
  - step9_react_vite_ts/src/audio/pianificatore.ts
  - step9_react_vite_ts/src/audio/sintesi.ts
  - step9_react_vite_ts/src/audio/motore.ts
  - step9_react_vite_ts/src/ui/Trasporto.tsx
  - step10_fullstack/README.md
---

# 22. Progetto finale

Finora hai letto codice scritto da altri e lo hai rotto e riparato. Sai farlo crescere senza che perda le qualità per cui l'abbiamo scelto? Il progetto propone sette incrementi sulla drum machine, dal più breve al più impegnativo, ciascuno con un criterio per sapere se è finito.

## Che cosa saprai fare

- Dividere una funzione nuova in passi che lasciano sempre l'applicazione funzionante.
- Scrivere il criterio di accettazione prima del codice, in una forma che un'altra persona possa controllare.
- Scegliere il modulo giusto da modificare, e accorgerti quando una modifica ne tocca troppi.
- Valutare il risultato con una griglia, e tornare al modulo che serve quando qualcosa non torna.

## Il problema

Aggiungere una funzione a un esempio didattico è facile. Aggiungerne sette, una sopra l'altra, è il modo in cui il codice buono diventa cattivo: ogni volta una scorciatoia ragionevole, un parametro facoltativo in più, una condizione speciale nel riduttore. Le tappe da 0 a 4 mostrano dove si arriva quando suono, stato e interfaccia si conoscono troppo.

Il progetto chiede perciò due cose insieme. La funzione deve esserci. E i confini costruiti nella parte IV devono restare in piedi: un dominio che non sa di React né dell'audio, un pianificatore puro, un motore che non sa chi lo guarda.

## Come è fatto un buon incremento

Un *incremento* è una modifica che si può consegnare da sola. Alla fine l'applicazione funziona, le prove vecchie passano, e c'è almeno una prova nuova che prima falliva. "Preparo la struttura per dopo" non lo è, perché nessuno può controllare se è riuscito.

Il *criterio di accettazione* è una frase che si può smentire. "L'esportazione funziona bene" non lo è. "Il file dura 4,4 secondi, con i colpi a non più di un millisecondo dall'istante previsto" sì: si misura, e chi lo fa non deve chiederti che cosa intendevi. Conviene scriverlo prima, quando non sai ancora che cosa ti farebbe comodo.

Per ogni incremento il lavoro si svolge così:

1. Scrivi il criterio e la prova che lo rappresenta, almeno per la parte pura. Guardala fallire.
2. Cambia i tipi. Il compilatore ti consegna l'elenco dei punti da aggiornare.
3. Completa il dominio, poi il motore, per ultima l'interfaccia.
4. Prova a mano ciò che le prove non vedono: l'ascolto, la tastiera, uno schermo stretto.
5. Rompi di proposito la riga più importante e controlla che una prova se ne accorga.
6. Scrivi tre righe sulla decisione più discutibile, con l'alternativa scartata e il motivo.

## Dove passano le modifiche

Prima di cominciare guarda quali parti ogni incremento dovrebbe toccare. Se la tua versione ne tocca molte di più, un confine è stato attraversato.

| Incremento | Dominio | Pianificatore | Motore | Interfaccia | Nuovo |
|---|---|---|---|---|---|
| 1. Chiudere il gesto | storia | | | cursori | |
| 2. Pattern concatenati | tipi, riduttore, convalida | sì | istantanea | sì | |
| 3. Ritmo in un indirizzo | convalida | | | bottone | codifica |
| 4. Esportazione WAV | | riuso | | bottone | rendering e formato |
| 5. Tastiera e MIDI | azione di registrazione | | tempo corrente | gestori | quantizzazione |
| 6. AudioWorklet | | riuso | sostituito | | processore |
| 7. Versione Next | archivio | | | confine client | pagine |

La colonna del pianificatore dice quanto vale averlo scritto come funzione pura. L'esportazione e il worklet lo riusano senza cambiarne una riga.

## Ripasso attraverso le tappe

Ogni tappa risolve un problema e ne lascia uno. Se una riga non ti è chiara, il modulo a fianco è quello da riaprire prima di cominciare.

| Tappa | Che cosa introduce | Che cosa lascia aperto | Moduli |
|---|---|---|---|
| 0 Vanilla | DOM, eventi, Web Audio | tutto globale, il tempo in mano a un timer | [01](01-browser-come-piattaforma.md), [02](02-eventi-event-loop-mvc.md), [03](03-web-audio-sintesi.md), [04](04-il-tempo-musicale.md) |
| 1 Module pattern | stato privato con le closure | ordine degli script affidato a chi scrive l'HTML | [05](05-closure-module-pattern.md) |
| 2 AMD | dipendenze dichiarate | una richiesta per modulo, sintassi pesante | [06](06-amd-dipendenze-dichiarate.md) |
| 3 CommonJS | sintassi semplice, un bundle, prove in Node | dipendenze note solo eseguendo | [07](07-commonjs-bundle-test.md) |
| 4 Moduli ES e Webpack | dipendenze statiche, eliminazione del codice morto | aggiornamento manuale del DOM | [08](08-es-modules-webpack.md) |
| 5 React CSR | interfaccia come funzione dello stato | pagina vuota finché il JavaScript non parte | [09](09-react-render-riconciliazione.md), [10](10-hook-effetti-chiusure.md) |
| 6 SSR | HTML pronto dal server | lavoro a ogni richiesta, hydration | [11](11-ssr-hydration.md) |
| 7 SSG | HTML pronto dalla build | contenuti che invecchiano | [12](12-ssg-isr.md) |
| 8 RSC e streaming | meno JavaScript al client, risposta a pezzi | due ambienti da tenere distinti | [13](13-rsc-streaming.md) |
| 9 Vite e TypeScript | dominio tipato, motore separato, prove | tutto in una scheda del browser | [14](14-typescript-dominio-reducer.md), [15](15-motore-audio-store-esterno.md), [16](16-design-system-accessibilita.md), [17](17-prove-misure-prestazioni.md) |
| 10 Full-stack | rotte, API, database, schema condiviso | nessun utente né autorizzazione | [18](18-spa-mpa-rotte.md), [19](19-dati-remoti-cache.md), [20](20-validazione-sicurezza.md), [21](21-dal-commit-alla-produzione.md) |

Un esercizio di ripasso che rende molto: scegli un gesto solo, "accendo il passo 5", e descrivi a voce che cosa accade in ciascuna tappa, dal clic al pixel e al suono. Dove esiti, lì c'è il modulo da rileggere.

Un secondo: per ogni coppia di tappe consecutive, di' che cosa si è perso nel passaggio. Qualcosa si perde quasi sempre. La tappa 0 si apre con un doppio clic, la 10 vuole Node, un database e due terminali.

## Esperimento guidato

Facciamo insieme il primo incremento, il più breve. Copia `step9_react_vite_ts/` in una cartella di lavoro ed esegui `npm install`, `npm run prove` e `npm run build`. Annota il numero di prove e il peso del bundle: sono la tua linea di partenza.

Il difetto è quello visto nel [modulo 14](14-typescript-dominio-reducer.md). Due trascinamenti separati dello stesso cursore diventano una sola voce da annullare.

1. Il criterio: "porto il tempo a 130, rilascio, lo porto a 150, premo Annulla: il tempo è 130". Scrivilo come prova dell'interfaccia. `trascina` è una funzione locale che invia `fireEvent.change` per ogni valore e poi `fireEvent.pointerUp`.

```tsx title="esempio"
  trascina([125, 130]);
  trascina([140, 150]);
  fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
  expect(tempo.value).toBe('130');
```

Eseguila. Deve fallire con `expected '120' to be '130'`: è rossa per il motivo giusto.

2. In `storia.ts` dai un nome alle chiavi dei gesti con `` type Gesto = 'brano/bpm' | 'brano/swing' | `traccia/volume:${Voce}` ``, e usalo al posto di `string` nel campo `gesto` e nel risultato di `gestoDi`. Poi aggiungi `| { readonly tipo: 'gesto/fine'; readonly gesto: Gesto }` ad `AzioneStoria`. In `riduciStoria` compaiono due errori di tipo, sulle chiamate a `riduci` e a `gestoDi`, perché il resto dell'unione non è più soltanto `Azione`. Gestisci il caso prima di quella riga:

```ts title="esempio"
if (azione.tipo === 'gesto/fine') return storia.gesto === azione.gesto ? { ...storia, gesto: null } : storia;
```

L'azione dice quale gesto chiudere, e non è una pignoleria. Se premi sul volume mentre il focus è sul tempo, Chromium cambia il valore del volume prima che il tempo riceva `blur`: una fine generica spezzerebbe il gesto appena cominciato. In jsdom, dove l'ordine lo decide la prova, non si vede.

3. In `Trasporto.tsx` dai a `Cursore` una prop `onFine` e collegala a `onPointerUp` e `onBlur` dell'`<input>`. La prova diventa verde.
4. Osserva la decisione nascosta in quei due eventi. Da tastiera ogni freccia è una modifica, e il gesto si chiude quando il cursore perde il focus: dieci pressioni valgono una voce. Con `onKeyUp` ne varrebbero dieci. Nessuna delle due è sbagliata; scegline una e scrivi perché.
5. Il volume delle tracce sta in `RigaTraccia.tsx`, che ha lo stesso difetto e non è ancora corretto. Completalo tu. Attenzione: `memo` confronta le prop di `RigaTraccia`, quindi non aggiungerle una funzione creata nella griglia a ogni render. Una creata dentro la riga e data al suo `<input>` va bene.
6. Togli `onPointerUp` e riesegui le prove. Se restano verdi, la prova non sta provando quello che credi.

L'incremento, volume compreso, è nell'implementazione di riferimento descritta nel laboratorio.

## Errori frequenti

Cominciare dall'interfaccia. Il bottone Esporta si disegna in un minuto e poi detta la forma di tutto il resto. Partendo dal dominio, il bottone arriva alla fine e chiama una funzione già provata.

Allargare lo stato con campi facoltativi. `patternCorrente?` e `catena?` descrivono anche combinazioni impossibili. Una struttura nuova, con la conversione da quella vecchia, costa di più subito e molto meno dopo.

Accettare un ingresso nuovo senza convalida. Un indirizzo incollato, un file MIDI, un messaggio da un worklet sono tutti `unknown`.

Provare soltanto il percorso felice. Permesso negato, indirizzo troncato, scheda in secondo piano fanno parte della funzione.

Rimandare la prova a mano alla fine. Un suono che scricchiola si scopre in dieci secondi di ascolto e in nessuna prova automatica.

## Laboratorio

Il laboratorio di questo modulo è il progetto, e a dire se è finito sono i criteri. In `corso/progetto-riferimento/` c'è un'implementazione possibile degli incrementi da 1 a 6, e in `corso/progetto-next/` una del 7, che parte anch'essa dalla tappa 9. Entrambe riportano le misure di ogni criterio e le alternative scartate: aprile dopo aver provato, altrimenti salti la parte in cui si sceglie. Gli incrementi 2-7 si fanno sulla tappa 9; se hai già lavorato sulla 10 puoi partire da lì, e in quel caso ogni cambio di forma del brano riguarda anche lo schema condiviso, l'archivio e una migrazione. Bastano tre incrementi per considerare concluso il corso, purché uno sia il 4 o il 6.

### Incremento 2. Pattern concatenati

Un brano diventa un insieme di pattern e una sequenza che dice in che ordine suonarli, per esempio A A B A. L'utente modifica un pattern mentre ne ascolta un altro.

La decisione centrale è che cosa sia il cursore del pianificatore: non più un numero da 0 a 15, ma una posizione nella sequenza e un passo. Mantieni la funzione pura. Volume e silenziamento sono del pattern o della traccia? Entrambe le risposte si difendono, sceglierne una e scriverla.

Criterio: con la sequenza A B, dove A ha soltanto la cassa, su tutti i passi, e B soltanto il rullante, su tutti i passi, quattro secondi simulati a 120 BPM danno sedici passi con colpi di cassa e poi sedici con colpi di rullante, senza passi persi o ripetuti al confine, con un timer regolare e con uno irregolare entro il margine. I brani salvati nel formato precedente si aprono ancora, come sequenza di un solo pattern. Annulla funziona anche dopo aver tolto un pattern dalla sequenza. Una sequenza non può restare vuota.

### Incremento 3. Ritmo in un indirizzo

La tappa 10 condivide un ritmo salvandolo su un server. Qui il ritmo sta tutto dentro l'indirizzo, e funziona anche per una pagina statica. Mettilo nel frammento, dopo `#`: quella parte non viene inviata al server, quindi non finisce nei suoi registri.

Il JSON del brano è lungo. Sei tracce di sedici passi a due bit sono 24 byte; con versione, tempo, swing, volumi e silenziamenti si sta in 34 byte, cioè 46 caratteri in base64url. Il volume compresso in un byte perde precisione: decidi quanta ne accetti.

Criterio: per tutti i modelli e per brani generati a caso, decodificare la codifica restituisce lo stesso brano, entro la tolleranza dichiarata per i valori continui. Un frammento troncato, con caratteri estranei, con una versione ignota o con il valore 3 in un passo viene rifiutato e la pagina si apre col brano salvato, dicendo perché. Aprire un indirizzo non sovrascrive il brano salvato senza chiedere, oppure si può annullare.

### Incremento 4. Esportazione WAV

`OfflineAudioContext` esegue un grafo audio senza riprodurlo, più in fretta del tempo reale, e restituisce i campioni. Le funzioni in `sintesi.ts` accettano già un `BaseAudioContext`, la classe da cui discendono sia il contesto normale sia quello offline.

```ts title="step9_react_vite_ts/src/audio/sintesi.ts"
type Suona = (ctx: BaseAudioContext, uscita: AudioNode, t: number, guadagno: number) => void;
```

Restano da fare tre cose: chiedere al pianificatore tutti i passi in una volta sola, con l'orizzonte mezzo passo prima della fine del brano (sul confine esatto, a molti tempi l'arrotondamento fa uscire un passo di troppo); ricostruire il grafo comune, compressore compreso; scrivere il file. Un WAV a 16 bit è un'intestazione di 44 byte seguita dai campioni, interi con segno in ordine little-endian. Un giro mono a 120 BPM e 48 kHz, due secondi, occupa 192.044 byte.

Attenzione alla coda: l'ultimo colpo suona dopo la fine dell'ultimo passo. Se tagli a due secondi netti si sente un clic, se allunghi il file il giro non si ripete più in modo continuo. Offri una scelta o motivala.

Criterio: la funzione che scrive l'intestazione ha una prova in Node sui singoli campi. Il file si apre in un programma esterno con durata e frequenza attese. In un brano con la sola cassa i colpi iniziano entro un millisecondo dagli istanti calcolati dal pianificatore, tolto il ritardo fisso del compressore: la specifica gli assegna un'anticipazione costante, e in Chromium ho misurato 6 ms. Valori oltre 1 vengono limitati, non fatti ripartire dal lato negativo.

### Incremento 5. Tastiera e MIDI

Sei tasti suonano le sei voci. Con la registrazione attiva, il colpo si scrive nel passo più vicino.

*Quantizzare* significa trovare quel passo. L'evento porta un istante in `timeStamp`, sull'orologio di `performance.now()`, mentre la griglia vive su quello del contesto audio. `getOutputTimestamp()` dà la corrispondenza fra i due. Un colpo suonato poco prima del passo 0 appartiene al giro successivo, non al 15. E chi suona segue ciò che sente, quindi la latenza di uscita conta.

Il MIDI[^midi] arriva dalla Web MIDI API: richiede un contesto sicuro e un permesso, e non tutti i browser la offrono. Un messaggio Note On con velocità 0 significa Note Off, ed è l'errore classico di chi comincia.

Criterio: la quantizzazione è una funzione pura, provata ai confini fra due passi e con lo swing. I tasti non interferiscono con un campo di testo né con le scorciatoie, e tenerne uno premuto non produce una raffica, perché gli eventi con `repeat` vengono ignorati. Senza MIDI, o a permesso negato, tutto il resto funziona e l'interfaccia lo dice.

### Incremento 6. AudioWorklet

Un AudioWorklet esegue codice tuo sul thread audio, a blocchi di 128 campioni: a 48 kHz, uno ogni 2,67 ms. Lì il timer non serve più, perché la funzione viene chiamata quando servono campioni e l'istante si conosce con esattezza.

È anche un ambiente severo. Non ci sono DOM né `fetch`, ciò che entra passa da una porta di messaggi, e superare il tempo a disposizione produce un buco udibile. Evita di creare oggetti a ogni blocco: la raccolta della memoria può cadere nel momento sbagliato. `pianifica` ne crea, quindi chiamala ogni tanto, con un po' di anticipo. Le voci vanno calcolate campione per campione, quindi parti da una sola, la cassa: una sinusoide la cui frequenza scende, moltiplicata per un inviluppo.

Il motore deve conservare la stessa superficie pubblica, `iscrivi`, `istantanea`, `avvia`, `ferma`, `aggiorna`, `prova` e `analizzatore`, che serve all'oscilloscopio. Se ci riesci, nessun componente cambia, ed è la dimostrazione che il confine era giusto. Controlla che il file del processore venga caricato anche nella build di produzione, non soltanto in sviluppo. In Vite un processore scritto in TypeScript si importa con `?worker&url`: con `new URL('./processore.ts', import.meta.url)` la build consegna il sorgente non compilato, e il ritorno al vecchio motore nasconde il guasto. Verifica quindi che il nodo nasca davvero.

Criterio: con la cassa su tutti i sedici passi a 120 BPM, bloccando il thread principale per 500 ms la cassa non perde colpi, mentre nella tappa 9 ne saltano almeno tre. Le altre voci saltano ancora, finché restano sul thread principale. Registra i due casi e confrontali. Le prove dell'interfaccia passano senza modifiche. Quando il browser non sa caricare il worklet si torna al motore precedente.

### Incremento 7. Versione con Next

Porta la tappa 9 dentro un'applicazione Next, con una pagina statica per ogni ritmo di partenza. L'HTML mostra già la griglia compilata; il suono si attiva nel browser.

Tre punti chiedono attenzione. `useSyncExternalStore` ha un terzo argomento, l'istantanea per il server, e senza quello il rendering sul server si interrompe con un errore. `localStorage` là non esiste: il brano salvato va letto dopo l'hydration, altrimenti i due alberi non coincidono. Il confine `'use client'` va messo il più in basso possibile, e il dominio non ne ha bisogno affatto.

C'è poi una decisione. La tappa 9 ha una pagina e un brano salvato; qui le pagine sono tre. Stabilisci che cosa vede chi apre Clave 3-2 dopo aver modificato Boom bap, e controlla che nessuna pagina scriva nell'archivio solo perché è stata aperta: l'effetto della tappa 9 salva già al montaggio, prima che il brano dell'utente sia stato letto. Passando da un ritmo all'altro il motore deve fermarsi, senza lasciare un contesto audio aperto per ogni pagina visitata.

Criterio: con JavaScript disabilitato la pagina di ogni ritmo mostra titolo e sequenza. La build elenca quelle pagine come statiche. Nessun avviso di hydration in console, neanche con un brano salvato diverso. Confronta il JavaScript trasferito con quello della tappa 9, misurato allo stesso modo, e spiega la differenza. Con lo script di `corso/progetto-next/`, che somma i byte gzip scaricati dal browser, la tappa 9 pesa 72,73 kB; Vite dichiara 73,53 per lo stesso file, perché comprime in un altro modo.

### Griglia di autovalutazione

Assegna a ogni riga 0, 1 o 2, e scrivi accanto la prova: un comando, un file, una registrazione. Senza prova vale 0.

| Aspetto | 0 | 1 | 2 |
|---|---|---|---|
| Criterio | assente o scritto dopo | scritto prima, in parte verificabile | scritto prima e controllabile da altri |
| Confini | il dominio importa React o l'audio | confini rispettati, con un'eccezione motivata | rispettati, e una parte viene riusata |
| Stati impossibili | affidati a condizioni sparse | in parte nei tipi | esclusi dai tipi, `unknown` agli ingressi |
| Prove | solo il percorso felice | anche errori e confini | e un guasto introdotto apposta viene scoperto |
| Tempo | dipende dal thread | corretto a riposo | corretto anche sotto carico, misurato |
| Accessibilità | serve il mouse | tastiera completa | tastiera, nomi, contrasto calcolato, schermo stretto |
| Costo | non misurato | bundle confrontato prima e dopo | anche i render contati |
| Decisioni | non scritte | scritte | scritte con l'alternativa scartata |

Da 12 in su, con nessuno zero, l'incremento è finito. Uno zero in "Confini" o in "Prove" va sistemato prima di passare al successivo, perché è il genere di debito che cresce.

## Domande di verifica

1. L'incremento 4 tocca `pianificatore.ts`? Se sì, che cosa ti fa sospettare?

<details><summary>Risposta</summary>

Non dovrebbe. La funzione accetta qualunque orizzonte, anche uno vicino alla fine del brano. Una modifica lì fa pensare che qualcosa di specifico dell'esportazione stia entrando nella logica comune.

</details>

2. Perché l'ordine consigliato è dominio, motore, interfaccia?

<details><summary>Risposta</summary>

Perché segue il verso delle dipendenze. Il dominio non conosce nessuno e si prova da solo; l'interfaccia conosce tutti. Cominciando dal basso ogni strato si appoggia su qualcosa di già verificato.

</details>

3. Aggiungi un nome al ritmo condiviso, e un ritmo arrivato da un indirizzo supera la convalida. Si può inserire quel nome nella pagina con `innerHTML`?

<details><summary>Risposta</summary>

No. La convalida garantisce la forma, non che un testo sia innocuo come HTML. React lo inserisce come testo e il problema non si pone, finché non si usa `dangerouslySetInnerHTML`. È l'argomento del modulo 20.

</details>

4. Quale tappa sceglieresti per una pagina di documentazione con una piccola demo sonora?

<details><summary>Risposta</summary>

Le idee della tappa 7 per il testo, che cambia di rado, con la demo come unica parte interattiva. Anche HTML semplice con un modulo ES basterebbe. La tappa 10 aggiungerebbe un server e un database che nessuno ha chiesto.

</details>

5. Il tuo incremento funziona ma ha richiesto modifiche in undici file. Che cosa fai?

<details><summary>Risposta</summary>

Guardo quali. Se sono i punti indicati dal compilatore dopo un cambio di tipo, è il costo atteso. Se la stessa conoscenza è ripetuta in più posti, manca un confine: lo sistemo in un incremento a parte, prima, e poi ripeto la modifica.

</details>

## Limite e passo successivo

Il corso ha seguito un'applicazione sola, e una scelta del genere ha un prezzo: ci sono problemi che una drum machine non pone. Moduli lunghi, traduzioni, collaborazione simultanea, grandi quantità di dati e lavoro in squadra su codice vecchio di anni restano fuori. Il metodo però si trasferisce: chiedersi di chi è uno stato, chi decide il tempo, che cosa si può calcolare senza effetti, e quale prova potrebbe smentirti.

Come passo successivo, prendi un'applicazione che usi ogni giorno, apri gli strumenti di sviluppo e prova a dire a quale tappa somiglia ogni sua parte. Raramente la risposta è una sola.

Per chiudere il cerchio, il [modulo 27](27-piattaforma-nativa.md) riscrive la macchina senza librerie e senza build, con ciò che il browser offre nel 2026.

## Fonti

- [MDN, OfflineAudioContext](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext)
- [MDN, AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet)
- [MDN, AudioContext.getOutputTimestamp](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp)
- [MDN, Web MIDI API](https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API)
- [MDN, URL, frammento](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment)
- [React, useSyncExternalStore, rendering sul server](https://react.dev/reference/react/useSyncExternalStore#adding-support-for-server-rendering)
- [Next.js, documentazione](https://nextjs.org/docs)

[^midi]: Musical Instrument Digital Interface, protocollo che trasporta eventi come note e velocità, non suono.
