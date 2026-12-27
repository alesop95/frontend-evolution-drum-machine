---
titolo: Prove, misure e prestazioni
parte: IV Progetto contemporaneo
tappa: 9
durata: 140
prerequisiti: [7, 8, 9, 14, 15, 16]
covers-paths:
  - step9_react_vite_ts/prove/riduttore.test.ts
  - step9_react_vite_ts/prove/pianificatore.test.ts
  - step9_react_vite_ts/prove/motore.test.ts
  - step9_react_vite_ts/prove/interfaccia.test.tsx
  - step9_react_vite_ts/prove/stile.test.ts
  - step9_react_vite_ts/src/ui/RigaTraccia.tsx
  - step9_react_vite_ts/vite.config.ts
  - step9_react_vite_ts/package.json
---

# 17. Prove, misure e prestazioni

Trentatré prove verdi. Che cosa sappiamo adesso che prima non sapevamo? Meno di quanto sembri, e lo si può dimostrare: basta rompere il codice di proposito e guardare chi se ne accorge.

## Che cosa saprai fare

- Dire quale classe di errori può vedere ciascun livello di prova, e quale no.
- Costruire sostituti finti che rispettano il contratto della cosa sostituita.
- Valutare una serie di prove con le mutazioni invece che con il numero di prove.
- Contare i render e collegarli a una causa, prima di ottimizzare.
- Leggere il peso di un bundle e scegliere lo strumento giusto per misurare un ritardo.

## Il problema

La tappa 4 ha un file di prove sul modello, nient'altro. Suono, timer e interfaccia non sono provati, perché sono intrecciati: `Audio` è un oggetto unico importato direttamente, e il tempo viene da `setInterval`. Provare "al passo 4 parte la cassa" richiederebbe un browser, un paio di orecchie e mezzo minuto.

Le separazioni dei moduli 14 e 15 cambiano la situazione. Il dominio è fatto di funzioni pure, il pianificatore riceve il tempo come numero, il motore riceve il contesto da fuori, i componenti ricevono il motore. A ogni confine si può infilare un sostituto. Resta da capire se le prove che ne nascono servono a qualcosa.

## Che cosa prova ogni livello

| File | Che cosa esegue davvero | Che cosa è finto | Che cosa non può vedere |
|---|---|---|---|
| `riduttore.test.ts` | dominio, storia, convalida | niente | che l'interfaccia invii l'azione giusta |
| `pianificatore.test.ts` | calcolo dei passi | il timer, simulato con un elenco di istanti | che il timer vero si svegli abbastanza spesso |
| `motore.test.ts` | motore e sintesi | contesto audio, orologio, fotogrammi | come suona, e se l'API vera accetta quelle chiamate |
| `interfaccia.test.tsx` | tutti i componenti, React compreso | motore, disegno del canvas | colori, sovrapposizioni, dimensioni |
| `stile.test.ts` | cascata CSS in jsdom[^jsdom] | puntatore, disposizione | dove finiscono gli elementi sullo schermo |

L'ultima colonna è la più utile. Nessuna riga la lascia vuota, e sommandole resta scoperto qualcosa: che la macchina suoni, che la griglia si scorra col dito, che un lettore di schermo la descriva bene. Per questo serve ancora provarla in un browser, a mano o con uno strumento che ne guidi uno.

I primi due livelli costano millisecondi e non hanno finzioni. Conviene mettere lì più logica possibile, e il modo per farlo è progettuale: spostare le decisioni in funzioni pure.

### Un finto col contratto giusto

Il motore finto di `interfaccia.test.tsx` non suona, ma mantiene le promesse che i componenti usano:

```tsx title="step9_react_vite_ts/prove/interfaccia.test.tsx"
function motoreFinto() {
  let stato = { inRiproduzione: false, passo: -1 };
  const ascoltatori = new Set<() => void>();
  const vai = (nuovo: typeof stato) => {
    stato = nuovo;
    ascoltatori.forEach((a) => a());
  };
```

`istantanea` restituisce `stato`, che cambia identità solo quando si chiama `vai`. Un finto che restituisse `{ ...stato }` violerebbe il contratto del [modulo 15](15-motore-audio-store-esterno.md) e proverebbe i componenti in condizioni inesistenti. `avvia` è asincrona, come quella vera; se non restituisse una promessa, `motore.avvia().catch(...)` fallirebbe in un componente corretto e il rifiuto non si potrebbe simulare.

C'è un debito, ed è visibile: `finto as unknown as MotoreAudio`. La doppia conversione zittisce il compilatore, perché una classe con campi privati non è sostituibile da un oggetto con la stessa forma. Se domani `MotoreAudio` cambiasse la firma di un metodo, il finto resterebbe indietro in silenzio. Un'interfaccia dichiarata a parte, implementata dalla classe e dal finto, farebbe parlare di nuovo i tipi.

Il finto del contesto audio fa la scelta opposta: un `Proxy` che risponde a qualunque metodo. Le prove non dipendono da quali nodi usa la sintesi, ma se il codice chiamasse un metodo inesistente nessuno protesterebbe. Un finto permissivo sposta il rischio sul browser vero.

## Una prova che non può fallire

Come si prova una prova? Si rompe il codice e si controlla che diventi rossa. Una modifica del genere si chiama *mutante*; se nessuna prova se ne accorge, il mutante è sopravvissuto.

Ho preso la prima stesura della tappa 9, con le sue 33 prove verdi, e l'ho rotta in 18 modi, uno per volta, su una copia. Le prove ne hanno scoperti 9. Alla revisione le prove sono diventate 45, e con gli stessi mutanti ne sono stati scoperti 15.

| Guasto introdotto | 33 prove | 45 prove |
|---|---|---|
| il riduttore ricrea tutte le tracce | scoperto | scoperto |
| il riduttore scrive sul brano ricevuto | scoperto | scoperto |
| i gesti non si fondono | scoperto | scoperto |
| Annulla non chiude il gesto | sopravvive | sopravvive |
| la chiave del volume non contiene la voce | sopravvive | sopravvive |
| manca il controllo dopo `resume()` | scoperto | scoperto |
| il controllo c'è, ma senza `#timer !== null` | sopravvive | scoperto |
| Ferma non abbassa l'uscita | sopravvive | scoperto |
| istantanea nuova a ogni lettura | scoperto | scoperto |
| si suonano anche i passi trascorsi | scoperto | scoperto |
| lo swing si accumula | scoperto | scoperto |
| `RigaTraccia` senza `memo` | sopravvive | scoperto |
| `Griglia` iscritta al passo corrente | sopravvive | scoperto |
| `onAscolta` ricreata a ogni render | sopravvive | scoperto |
| il suono parte due volte | scoperto | scoperto |
| `App` non consegna il brano al motore | sopravvive | scoperto |
| la sintesi ignora l'istante ricevuto | scoperto | scoperto |
| cassa e rullante scambiati | sopravvive | sopravvive |

Guarda la terzultima riga. Togliendo `motore.aggiorna(brano)` la macchina suona per sempre il ritmo iniziale, qualunque cosa si clicchi: è rotta nella sua funzione principale, con 33 prove su 33 verdi. Ogni pezzo era provato, il filo fra i due no.

Tre mutanti passano ancora. Ecco le prove che li scoprono, eseguite e verificate su una copia; la terza osserva la sintesi invece dei nodi.

```ts title="esempio"
it('dopo annulla lo stesso cursore apre una voce nuova', () => {
  const s = applica([{ tipo: 'brano/bpm', bpm: 130 }, { tipo: 'annulla' }, { tipo: 'brano/bpm', bpm: 140 }]);
  expect(riduciStoria(s, { tipo: 'annulla' }).presente.bpm).toBe(120);
});

it('due volumi diversi sono due voci', () => {
  const s = applica([
    { tipo: 'traccia/volume', voce: 'kick', volume: 0.1 },
    { tipo: 'traccia/volume', voce: 'hat', volume: 0.2 },
  ]);
  expect(s.passato).toHaveLength(2);
});

// Nel motore, con vi.spyOn su SINTESI.kick e SINTESI.snare: al primo passo
// deve essere chiamata la prima e non la seconda.
```

Inseguire il cento per cento non è l'obiettivo. Alcuni mutanti sono equivalenti all'originale, altri riguardano dettagli su cui non vuoi vincolarti. Un sopravvissuto pone una domanda: questo comportamento è una promessa? Se sì, manca una prova.

### Due modi di ingannarsi

La prova originale sul costo della riproduzione si chiamava "muove la testina senza modificare i 96 bottoni", e osservava le mutazioni del DOM. Ma React non tocca il DOM se il risultato è uguale: anche ridisegnando inutilmente tutte le righe, i bottoni restano fermi. La prova era vera e guardava la cosa sbagliata. Quella aggiunta in revisione conta i render, spiando un metodo che ogni riga chiama quando viene disegnata:

```tsx title="step9_react_vite_ts/prove/interfaccia.test.tsx"
    const griglia = vi.spyOn(tracce, 'map');
    const righe = tracce.map((t) => vi.spyOn(t.passi, 'map'));
    griglia.mockClear();
// ...
    fireEvent.click(screen.getByRole('button', { name: 'Silenzia Kick' }));
    expect(righe.map((s) => s.mock.calls.length > 0)).toEqual([true, false, false, false, false, false]);
```

Il prezzo è la dipendenza da un dettaglio: se una riga smettesse di usare `passi.map`, la prova andrebbe riscritta.

Il secondo inganno è più sottile. Due prove di stile erano verdi e non leggevano nulla. Vitest, se non gli si dice altro, consegna i file CSS come testo vuoto: senza regole, la testina, che allora era una fascia colorata, aveva sfondo `rgba(0, 0, 0, 0)`, trasparente. La funzione che estrae i numeri ne ricavava 0, 0, 0, cioè nero, e il contrasto del nero sul bianco della pagina di allora è 21:1. Promossa.

```ts title="step9_react_vite_ts/vite.config.ts"
  // Senza questa riga Vitest consegna i CSS come testo vuoto e le prove di stile non leggono nulla.
  test: { css: true },
```

La morale pratica: una prova nuova va vista rossa almeno una volta. Se nasce verde, non sai ancora se può diventare di un altro colore.

## Il costo dei render

Un *render* è la chiamata della funzione di un componente. Non implica modifiche al DOM. Ho contato le chiamate con un contatore globale dentro `Griglia` e `RigaTraccia`, su una copia, in jsdom, senza `StrictMode`. Sono conteggi, non tempi, quindi non dipendono dalla macchina.

| Evento | Versione attuale: righe, griglia | Senza `memo` | Senza `memo`, griglia iscritta al passo |
|---|---|---|---|
| montaggio | 6, 1 | 6, 1 | 6, 1 |
| clic su un passo | 1, 1 | 6, 1 | 6, 1 |
| cambio di tempo | 0, 1 | 6, 1 | 6, 1 |
| quindici passi di riproduzione | 0, 0 | 0, 0 | 90, 15 |
| focus su una cella della stessa riga | 1, 1 | 6, 1 | 6, 1 |
| focus su un'altra riga | 2, 1 | 6, 1 | 6, 1 |

Si leggono due strategie. La prima è *mettere lo stato dove serve*: la riproduzione non costa nulla alla griglia perché soltanto `Testina` è iscritta al passo, e questo vale anche senza `memo`. La seconda è *saltare il lavoro inutile*, cioè `memo`, che riduce il costo delle modifiche.

La prima viene prima. Con la griglia iscritta, ogni sedicesimo richiamerebbe sei righe e 96 bottoni; `memo` lo nasconderebbe, e la prima prop instabile lo farebbe tornare.

### Quanto è fragile memo

`memo` confronta ogni prop con `Object.is`. Ne basta una nuova per vanificarlo. Sostituendo `onAscolta={ascolta}` con una freccia scritta sul posto, clic e cambio di tempo tornano a 6 righe: `memo` è ancora lì, e in più si paga il confronto. Nella tappa 5 succede proprio questo. `StepButton` è avvolto in `memo`, ma riceve `onClick={() => toggleStep(i)}`, una funzione nuova a ogni render, e il commento che promette di ridisegnare solo il bottone cambiato non corrisponde a ciò che accade.

React Compiler affronta il problema da un'altra parte. In fase di build analizza i componenti e inserisce da sé la memorizzazione di valori, funzioni ed elementi, purché il codice rispetti le regole di React. Con esso la freccia sul posto smetterebbe di essere un errore di prestazioni. Non lo renderebbe superfluo saper ragionare: nessun compilatore sposta un'iscrizione dalla griglia alla testina, perché è una scelta di architettura. La tappa 9 non lo usa. Il plugin per React di Vite lo prevede con una configurazione a parte; per adottarlo servirebbe una misura prima e una dopo, che qui non ho fatto.

## Peso e tempi

La build della tappa 9 produce un file JavaScript di 231,65 kB, 73,53 kB dopo gzip. Le cifre sono quelle stampate da `vite build`, versione 8.4.6, con React 19.3.1. Quanto è nostro? Ho sostituito `main.tsx` con uno che disegna un solo paragrafo e ho ripetuto la build:

| Build | Grezzo | Gzip |
|---|---|---|
| tappa 9 | 231,65 kB | 73,53 kB |
| React con un solo paragrafo | 218,29 kB | 68,33 kB |
| differenza | 13,36 kB | 5,20 kB |

Dopo gzip l'intera applicazione, motore audio compreso, è circa un quattordicesimo di ciò che si scarica. Riscrivere una funzione per risparmiare byte qui non ha senso: la leva è una sola, usare o no React, e in quale parte della pagina. È la discussione dei moduli 11-13 vista dal lato dei numeri.

Il gzip misura il trasferimento. Il browser però analizza ed esegue i byte decompressi, quindi su un telefono lento conta anche la prima colonna.

### Con che cosa si misura un ritardo

Per un tempo servono strumenti diversi, a seconda della domanda.

Il pannello Performance registra tutto ciò che fa il thread principale. Si usa quando "va a scatti": si cercano le attività lunghe, oltre 50 ms, e si guarda che cosa contengono. Per questa applicazione la soglia interessante è un'altra, 95 ms, il ritardo che la finestra del pianificatore riesce ad assorbire. Il rallentamento della CPU simulato dagli strumenti aiuta a trovarla.

Il Profiler degli strumenti di React risponde a una domanda più stretta: quali componenti sono stati ridisegnati in un aggiornamento, quanto è durato e, attivando l'opzione, perché. È il posto dove verificare la tabella dei conteggi con i propri occhi. In sviluppo i tempi sono gonfiati dai controlli aggiuntivi, quindi si confrontano fra loro e non si citano come assoluti.

Il componente `<Profiler>`, usato in `interfaccia.test.tsx`, riferisce le stesse misure al codice.

`performance.now()` attorno a una funzione va bene per un calcolo isolato, ripetuto molte volte. Una prova nel progetto lo usa: dopo un'ora simulata in secondo piano, riallineare la testina deve richiedere meno di 200 ms. Una soglia in millisecondi dentro una prova è sempre delicata, perché dipende dalla macchina e dal carico. Qui è tollerabile perché separa due ordini di grandezza, pochi millisecondi contro secondi, e non due versioni quasi uguali.

Un numero da solo non è una misura. Occorrono la macchina, la versione, il modo e il numero di ripetizioni, e soprattutto un termine di paragone.

## Esperimento guidato

Lavora su una copia della tappa 9: romperai il codice, e l'originale serve intatto.

1. Esegui `npm run prove` e annota il totale.
2. In `App.tsx` elimina `motore.aggiorna(brano);` e riesegui. Leggi il nome della prova rossa: dice che cosa si è rotto senza aprire il file? Ripristina.
3. In `storia.ts` cambia ``return `${azione.tipo}:${azione.voce}`;`` in `return azione.tipo;`. Tutto verde. Muovi a mano il volume della cassa e poi quello del piatto, premi Annulla una volta e osserva che tornano indietro entrambi. Scrivi la prova, guardala fallire, ripristina il codice, guardala passare.
4. In `vite.config.ts` togli `test: { css: true }` ed esegui solo `npx vitest run prove/stile.test.ts`. Tre prove falliscono e una passa. Spiega perché quella che passa non dovrebbe rassicurarti.
5. Installa l'estensione React Developer Tools, avvia `npm run dev`, apri il Profiler, registra tre secondi di riproduzione e poi un clic su un passo. Controlla che durante la riproduzione compaia solo `Testina`.
6. Nel pannello Performance attiva un rallentamento della CPU e registra mentre trascini il cursore del tempo a musica avviata. Cerca attività oltre i 95 ms.

## Errori frequenti

Misurare la qualità con la copertura. Una riga eseguita senza asserzioni conta come coperta. La copertura dice con certezza che cosa non è provato, non che cosa lo è.

Rifare il calcolo dentro la prova. Se l'atteso si ottiene con la stessa formula del codice, l'errore compare da entrambe le parti. Meglio valori scritti a mano: a 120 BPM un sedicesimo dura 0,125.

Confrontare numeri in virgola mobile con l'uguaglianza esatta. Due calcoli corretti possono differire nell'ultimo bit. `toBeCloseTo` dichiara la tolleranza.

Mettere `memo` e `useCallback` ovunque. Dove le props cambiano sempre si aggiunge un confronto inutile, e ogni `useCallback` ha un elenco di dipendenze che può sbagliare.

Ottimizzare la cosa misurabile invece di quella lenta. Se il collo di bottiglia è la rete, il render più rapido del mondo aspetta lo stesso.

## Laboratorio

`laboratori/17-mutanti/` capovolge i ruoli. Il pianificatore è già scritto, in tredici versioni: due corrette ma diverse fra loro, undici con un guasto ciascuna. Tu scrivi i casi di prova. Devono scoprire tutti i mutanti, lasciar passare entrambe le versioni corrette e non contenere casi inutili. Dalla cartella `corso/`, in PowerShell:

```powershell
node --test laboratori/17-mutanti/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/17-mutanti/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Il caso già presente è un esempio negativo: passa con tutte e tredici le versioni. Leggi il contratto in testa al file e scrivi un caso per ogni frase. Se un'implementazione corretta fallisce, la tua prova pretende qualcosa che il contratto non promette.

## Domande di verifica

1. Perché la prova sulle mutazioni del DOM non si accorgeva di `memo` mancante?

<details><summary>Risposta</summary>

Perché un render superfluo produce lo stesso risultato, e React non modifica il DOM quando non trova differenze. Il costo sta nelle chiamate delle funzioni e nel confronto, che dal DOM non si vedono.

</details>

2. Un finto più severo dell'originale è un problema?

<details><summary>Risposta</summary>

Può fallire dove il codice vero funzionerebbe, quindi segnala falsi errori, ma non nasconde guasti. Il finto pericoloso è quello più permissivo: accetta chiamate che in produzione falliranno.

</details>

3. Tutte le prove restano verdi dopo aver invertito una condizione. Quali spiegazioni sono possibili?

<details><summary>Risposta</summary>

Nessuna prova esegue quella riga, oppure la esegue senza verificarne l'effetto, oppure il finto rende i due rami indistinguibili, oppure la condizione è superflua e il mutante è equivalente. Nell'ultimo caso si può semplificare il codice.

</details>

4. Durante la riproduzione conviene di più `memo` sulle righe o l'iscrizione nella sola `Testina`?

<details><summary>Risposta</summary>

L'iscrizione. Con lo stato letto solo dalla testina i render della griglia sono zero anche senza `memo`. `memo` serve per gli altri eventi, clic e cambi di tempo.

</details>

5. Dimezzando il codice dell'applicazione, di quanto calerebbe il JavaScript trasferito?

<details><summary>Risposta</summary>

Di circa 2,6 kB su 73,5, il 3,5%. Quasi tutto il peso è di React.

</details>

## Limite e passo successivo

La tappa 9 finisce qui: un client solido, provato, accessibile, che vive interamente in una scheda del browser. Il brano sta in `localStorage`, quindi non segue l'utente su un altro computer e non si può mandare a nessuno. C'è una sola schermata, e il suo indirizzo non dice che cosa si sta guardando. Il [modulo 18](18-spa-mpa-rotte.md) parte dall'indirizzo e apre la parte che collega il client a un sistema.

## Fonti

- [Vitest, guida](https://vitest.dev/guide/)
- [Vitest, opzione css](https://vitest.dev/config/css)
- [Testing Library, ordine di preferenza delle query](https://testing-library.com/docs/queries/about/#priority)
- [React, memo](https://react.dev/reference/react/memo)
- [React, Profiler](https://react.dev/reference/react/Profiler)
- [React Compiler](https://react.dev/learn/react-compiler)
- [Chrome DevTools, pannello Performance](https://developer.chrome.com/docs/devtools/performance)
- [MDN, performance.now](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now)

[^jsdom]: Implementazione in JavaScript del DOM e di parte del CSS, usata per eseguire prove in Node. Non calcola la disposizione degli elementi e non disegna.
