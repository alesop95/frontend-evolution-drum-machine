---
titolo: Design system e accessibilità
parte: IV Progetto contemporaneo
tappa: 9
durata: 130
prerequisiti: [1, 2, 9, 14, 15]
covers-paths:
  - step9_react_vite_ts/src/stile/macchina.css
  - step9_react_vite_ts/src/stile/app.css
  - step9_react_vite_ts/src/ui/Griglia.tsx
  - step9_react_vite_ts/src/ui/RigaTraccia.tsx
  - step9_react_vite_ts/src/ui/Trasporto.tsx
  - step9_react_vite_ts/src/ui/nomi.ts
  - step9_react_vite_ts/prove/stile.test.ts
---

# 16. Design system e accessibilità

Quanto di ciò che chiamiamo "aspetto" si può calcolare e provare? Partiamo dai colori della tappa 0, che vogliamo conservare, e li portiamo su novantasei tasti usabili con tastiera, dito e schermo stretto. Lungo la strada diverse questioni di gusto diventano numeri e comportamenti verificabili.

## Che cosa saprai fare

- Ricavare i token da un aspetto esistente e separarli dalle regole che li applicano.
- Calcolare a mano e in codice il rapporto di contrasto WCAG[^wcag], e sapere quale soglia vale per che cosa.
- Realizzare il focus itinerante in una griglia di comandi, senza rubare tasti al browser.
- Dare a un comando un nome che ne dica anche lo stato.
- Controllare bersagli, movimento, scorrimento e schermi stretti con criteri precisi.

## Il problema

Nella tappa 5 un passo della sequenza è fatto così:

```jsx title="step5_react_csr/step5_react_csr/src/components/StepButton.jsx"
    <div
      className={`step ${STEP_COLORS[group]}${active ? ' active' : ''}`}
      onClick={onClick}
      data-step={index}
    >
      <div className={`dot${on ? ' on' : ''}`} />
    </div>
```

Con il mouse funziona. Con la tastiera non esiste: un `div` non riceve il focus e non reagisce a Invio. Per un lettore di schermo è un contenitore vuoto, senza nome, ruolo o stato. L'informazione "acceso" sta soltanto in un colore.

Dal [modulo 01](01-browser-come-piattaforma.md) sappiamo che un `<button>` risolve gratis buona parte della questione. Nella tappa 9 i bottoni sono 96, su sei righe, e altre domande restano aperte. Quante volte bisogna premere Tab per attraversarli? Come si distingue un passo acceso da uno accentato senza vedere i colori? Il punto scuro di un passo spento si vede abbastanza sul suo tasto?

## Token contro valori sparsi

L'aspetto della drum machine è un dato, non una scelta di questa tappa: fondo scuro, pannello grigio, tasti rossi, arancio, gialli e bianchi, una spia in ogni passo. Nella tappa 0 però ogni valore è scritto dentro la regola che lo usa. `#9ec5fe` vi compare quattro volte, e niente dice se siano quattro decisioni o una sola ripetuta.

Un *token* è una decisione con un nome. Il foglio `macchina.css` raccoglie i colori originali e li nomina per ruolo:

```css title="step9_react_vite_ts/src/stile/macchina.css"
  --sfondo: #1a1a2e;         /* pagina */
  --pannello: #3a3a3a;       /* corpo della macchina */
  --profilo: #555;           /* filo attorno al corpo */
  --barra: #8a8e91;          /* piano su cui poggiano i tasti */
  --canale: #4a3a3a;         /* fascia di uno strumento */
  --fondo-onda: #0d0d0d;     /* schermo dell'oscilloscopio */
```

Il nome dice a che cosa serve il colore, ed è la parte che conta. Cambiare `--celeste` costa una riga. Le proprietà personalizzate CSS, a differenza delle variabili di un preprocessore, esistono nel browser: si ereditano, si ridefiniscono dentro una regola e si leggono da JavaScript. L'oscilloscopio lo fa con `getPropertyValue('--verde')`, perché un canvas non applica i fogli di stile a ciò che vi si disegna.

I token stanno in un file e le regole in un altro, `app.css`. La tappa 10 usa lo stesso `macchina.css` senza modifiche e aggiunge le proprie regole.

### Accendere una colonna senza altri render

La ridefinizione di un token risolve anche un problema di prestazioni. Nella tappa 0 il passo che suona si schiarisce, il suo punto diventa giallo e si accende la spia dello strumento. Farlo in React vorrebbe dire iscrivere tasti e canali al passo corrente. Qui si ridisegna soltanto la testina, che porta il proprio numero in un attributo, e il resto lo decide il CSS:

```css title="step9_react_vite_ts/src/stile/app.css"
.griglia:has([data-testina='15']) .riga:not([data-muta='true']) .passo[data-passo='15'] {
  --punto-acceso: var(--punto-suona);
  filter: brightness(1.2) saturate(1.8);
}
```

`:has()` seleziona la griglia in base a ciò che contiene. Serve un selettore per ognuno dei sedici passi, perché il CSS non sa confrontare i valori di due attributi. È ripetitivo, ma non costa nemmeno un render.

## Il contrasto si calcola

WCAG 2.2 definisce il contrasto fra due colori come un rapporto fra *luminanze relative*. Le soglie di livello AA[^aa] che ci riguardano sono 4,5:1 per il testo normale, 3:1 per il testo grande e, criterio 1.4.11, 3:1 per ciò che serve a riconoscere un comando o a capire un grafico.

I valori esadecimali non sono proporzionali alla luce emessa: sono codificati con una curva, che va tolta prima di sommare. Facciamo i conti per il punto spento della tappa 0, `#662222`, sul tasto rosso `#e84040`.

| Colore | Canale | Valore | Diviso 255 | Linearizzato | Peso | Contributo |
|---|---|---|---|---|---|---|
| punto | R | 102 | 0,4000 | 0,1329 | 0,2126 | 0,0282 |
| punto | G | 34 | 0,1333 | 0,0160 | 0,7152 | 0,0114 |
| punto | B | 34 | 0,1333 | 0,0160 | 0,0722 | 0,0012 |
| tasto | R | 232 | 0,9098 | 0,8070 | 0,2126 | 0,1716 |
| tasto | G | 64 | 0,2510 | 0,0513 | 0,7152 | 0,0367 |
| tasto | B | 64 | 0,2510 | 0,0513 | 0,0722 | 0,0037 |

La linearizzazione è ((c + 0,055) / 1,055) elevato a 2,4. Per i valori fino a 0,04045 si usa invece c / 12,92. La luminanza è la somma dei contributi: 0,0408 per il punto, 0,2119 per il tasto. Il rapporto è

```text title="esempio"
(0,2119 + 0,05) / (0,0408 + 0,05) = 0,2619 / 0,0908 = 2,88
```

Non raggiunge 3, e il punto è ciò che fa riconoscere un passo spento. Scurendolo appena, a `#5a1e1e`, la luminanza scende a 0,0320 e il rapporto sale a 3,20. A occhio la differenza si nota a malapena: l'aspetto resta quello.

Lo stesso ragionamento crea un token in più. Il filo attorno al pannello è `#555`, e come decorazione va bene. Attorno a un bottone è ciò che dice dove premere, e deve essere più chiaro:

```css title="step9_react_vite_ts/src/stile/app.css"
  /* Bordo dei comandi: il #555 originale ha contrasto 1,5:1 sul pannello, sotto il 3:1 richiesto. */
  --bordo-comando: #999;
```

La soglia dipende dalla funzione, non dal colore. Due compiti, due token.

| Coppia | Rapporto | Soglia | Esito |
|---|---|---|---|
| testo sul pannello | 8,62 | 4,5 | passa |
| note `--testo-tenue` sul pannello | 4,90 | 4,5 | passa |
| `--celeste` sul pannello | 6,43 | 4,5 | passa |
| Avvia, verde chiaro su verde | 4,64 | 4,5 | passa |
| Ferma, rosso chiaro su rosso | 4,88 | 4,5 | passa |
| `--bordo-comando` sul pannello | 3,99 | 3 | passa |
| punto spento sul tasto rosso | 3,20 | 3 | passa |
| punto acceso contro punto spento | 3,52 | 3 | passa |
| punto acceso sul tasto rosso | 1,10 | 3 | non basta da solo |
| `--profilo` sul pannello | 1,53 | 3 | solo decorazione |

La penultima riga è il caso più interessante. Il rosso del punto acceso sul tasto rosso quasi scompare, e nella tappa 0 lo salva solo l'alone. Qui il punto acceso conserva il bordo scuro del punto spento: è il bordo a staccarlo dal tasto, e il colore originale non cambia.

Un consiglio pratico: il confronto si fa sul valore pieno. 2,996 mostrato come 3,00 resta insufficiente.

### Due difetti che i token da soli non mostrano

Il primo riguarda il contorno del focus. Deve vedersi sul pannello scuro, sulla barra grigia e su tasti di quattro colori, e nessun colore singolo ci riesce: il bianco, 11,37:1 sul pannello, sul tasto bianco sparisce. La soluzione è un anello bianco fra due anelli quasi neri. Bianco e nero stanno a 18,88:1 fra loro, quindi il contorno si vede qualunque cosa abbia sotto.

Il secondo nasce dalla cascata. Il bottone Silenzia premuto ha testo scuro su celeste, 10,67:1. Con il puntatore sopra concorrono due regole: `button:hover:not(:disabled, [aria-disabled='true'])`, che imposta un fondo grigio, e `.muto[aria-pressed='true']`. La specificità della prima è (0,2,1), quella della seconda (0,2,0). Vincerebbe il fondo grigio sotto un testo rimasto scuro, illeggibile. Nessuno dei due colori è sbagliato, lo è la combinazione. Per questo il secondo selettore compare anche con `:hover`, e una prova in `stile.test.ts` calcola il contrasto dagli stili risultanti e non dai token.

Neanche il contrasto pieno esaurisce la questione del colore. Un passo acceso e uno accentato non vanno distinti per tinta: qui il secondo è un punto più grande, con il centro bianco. "Non solo colore" è il criterio 1.4.1.

## La griglia da tastiera

Se tutti e 96 i bottoni fossero raggiungibili con Tab, per arrivare all'elenco dei ritmi bisognerebbe premerlo un centinaio di volte. La convenzione delle interfacce composte è un'altra: Tab entra ed esce dal gruppo, le frecce si muovono al suo interno.

La tecnica si chiama *focus itinerante*. Una sola cella ha `tabIndex` 0, le altre -1, cioè focalizzabili da codice ma fuori dal giro di Tab.

```tsx title="step9_react_vite_ts/src/ui/RigaTraccia.tsx"
          tabIndex={passo === passoFocus ? 0 : -1}
          aria-label={`${nome}, passo ${passo + 1}, ${NOMI_INTENSITA[intensita]}`}
          onFocus={() => onFocus(riga, passo)}
```

Quando una cella riceve il focus, per una freccia o per un clic, `onFocus` aggiorna la posizione e lo zero la segue. Uscendo con Tab e rientrando si torna dove si era. Il gestore dei tasti calcola la destinazione e sposta il focus vero:

```tsx title="step9_react_vite_ts/src/ui/Griglia.tsx"
    // Le frecce sul cursore del volume devono continuare a muovere il volume.
    if (!(e.target instanceof HTMLElement) || e.target.dataset['passo'] === undefined) return;
    // Alt+Freccia sinistra è Indietro nel browser: le combinazioni non si intercettano.
    if (e.altKey || e.ctrlKey || e.metaKey) return;
```

Metà del lavoro sta in ciò che il gestore non fa. L'evento risale fino alla griglia anche dal cursore del volume, che con le frecce ha già un comportamento suo. `preventDefault` viene chiamato solo per i sei tasti riconosciuti: Tab, Invio e la barra spaziatrice restano al browser, che sa già trasformare gli ultimi due in un clic sul bottone.

Un solo `keydown` sulla griglia serve 96 celle. È la delega vista nel [modulo 02](02-eventi-event-loop-mvc.md).

## Nomi, ruoli, stati

Un comando ha un *nome accessibile*, un ruolo e, se serve, uno stato. Il bottone fornisce il ruolo. Il nome di un passo, "Snare, passo 3, acceso", viene da `aria-label`, perché il bottone non contiene testo.

Lo stato è nel nome, e non in `aria-pressed`, perché i valori sono tre. `aria-pressed` ammette `true`, `false` e `mixed`, e "mixed" significa parzialmente premuto, che non è "accentato". Il bottone Silenzia invece ha due stati, e usa `aria-pressed` con un nome fisso. Se cambiassero entrambi, "Riattiva Kick, premuto", nessuno capirebbe quale dei due vale.

Il testo visibile di Silenzia è "M", che nel nome non compare. Il criterio 2.5.3 chiede che il nome contenga l'etichetta visibile, per chi comanda a voce; il documento esplicativo del W3C esclude però i caratteri usati come simboli, come la B del grassetto. È un caso al limite, e una "M" non è universale quanto una B.

I cursori hanno `aria-valuetext`. Senza, un lettore annuncerebbe "0,33"; con, "33%". L'errore di avvio dell'audio è un paragrafo con `role="alert"`, che viene annunciato quando compare. La testina, la spia e la manopola sono elementi vuoti e puramente visivi, quindi sono `aria-hidden`; la manopola ripete con l'angolo il valore del cursore che le sta accanto. Annunciare il passo con una regione live vorrebbe dire otto annunci al secondo sopra la musica.

Gli stessi nomi servono alle prove. `getByRole('button', { name: 'Snare, passo 3, spento' })` trova il passo come lo troverebbe un lettore di schermo, e se l'accessibilità si rompe si rompe anche la prova.

## Spazio, dito, movimento

Il criterio 2.5.8 chiede bersagli di almeno 24 per 24 pixel CSS. I passi sono larghi almeno 36 pixel, e 40 sugli schermi stretti, dove si usa il dito, e alti 56. Con sedici colonne e i comandi la griglia chiede quasi 900 pixel: non può stare in un telefono, e rimpicciolirla renderebbe i passi intoccabili. Quindi scorre, dentro il proprio contenitore e non con tutta la pagina. Il criterio 1.4.10 sull'adattamento prevede un'eccezione per i contenuti che richiedono due dimensioni.

Lo scorrimento porta un problema nuovo. La colonna con nome e volume è fissa, con `position: sticky`, per sapere sempre su quale traccia si lavora. Tornando indietro con la freccia sinistra, il browser scorre quanto basta perché la cella sia nel contenitore, ma la cella può finire sotto la colonna fissa. Il focus c'è e non si vede.

```css title="step9_react_vite_ts/src/stile/app.css"
.scorrevole { overflow-x: auto; margin-top: 0.75rem; border-radius: 6px; background: var(--barra); scroll-padding-left: 15.5rem; }
```

`scroll-padding-left` dichiara che i primi 15,5rem non contano come area visibile, e il browser scorre di più. WCAG 2.2 ha un criterio apposta, il 2.4.11: l'elemento col focus non può essere nascosto del tutto. In Chromium, a 375 pixel, senza il margine alcune celle spariscono per intero; con il margine nessuna. Il minimo è rispettato, la visibilità piena no: `focus()` non scorre quando la cella si vede già in parte, e sul bordo destro di uno schermo da 320 pixel ne restava visibile il 3%. Perciò la `Griglia` aggiunge `scrollIntoView({ block: 'nearest', inline: 'nearest' })` dopo il focus. Provando ogni cella da molte posizioni di scorrimento, a 375 pixel, nessuna resta coperta.

Sugli schermi stretti il volume scende sotto il nome invece di sparire. Nascondere un comando su mobile significa decidere che chi usa un telefono non ne ha bisogno.

Per il movimento la regola è scritta al contrario di come la si vede di solito:

```css title="step9_react_vite_ts/src/stile/app.css"
@media (prefers-reduced-motion: no-preference) {
  .passo::after { transition: background-color 50ms, box-shadow 50ms; }
}
```

L'animazione si aggiunge a chi non ha espresso preferenze. Se la media query mancasse o non fosse capita, il risultato sarebbe la versione ferma. La testina continua a muoversi anche con il movimento ridotto, perché è informazione e si arresta con Ferma.

## Esperimento guidato

Avvia una copia della tappa 9 con `npm run dev`.

1. Metti via il mouse. Con Tab raggiungi la griglia, accendi tre passi sul rullante, abbassa il volume del piatto, avvia e ferma. Conta le pressioni di Tab dalla prima cella all'uscita dalla griglia: ogni riga ha due comandi oltre ai passi, quindi non è una sola. Il focus itinerante riduce le fermate dei passi, non quelle degli altri comandi.
2. Negli strumenti di sviluppo seleziona un passo e apri il pannello dell'accessibilità. Leggi nome e ruolo, premi Invio, rileggi.
3. Attiva l'emulazione del telefono a 375 pixel e percorri una riga verso destra e poi verso sinistra con le frecce. Togli `scroll-padding-left` e ripeti: osserva dove finisce la cella al ritorno.
4. In `macchina.css` rimetti `#662222` come `--punto-spento` ed esegui `npm run prove`. Fallisce la prova sul punto, con il messaggio `expected 2.88... to be greater than or equal to 3`. Il contorno del focus, però, non lo controlla nessuno: aggiungi tu un'asserzione.
5. Nel pannello Rendering attiva l'emulazione di `forced-colors: active`, la modalità a contrasto elevato di Windows. In quella modalità il browser sostituisce i colori di sfondo, e qui tasti e punti sono fatti proprio di sfondi. Togli il blocco `@media (forced-colors: active)` in fondo ad `app.css` e guarda che cosa resta del ritmo. Poi rimettilo e spiega ogni riga: quali elementi rinunciano alla sostituzione, e perché soltanto quelli.

## Errori frequenti

Togliere il contorno del focus perché "è brutto". `:focus-visible` lo mostra quando serve, in genere non dopo un clic del mouse. Si può cambiarne la forma, non eliminarlo.

Usare `tabIndex` maggiore di zero per mettere in ordine. Crea un secondo ordine che precede tutto il resto della pagina. L'ordine giusto è quello del documento.

Aggiungere `role="button"` a un `div` e fermarsi. Il ruolo promette un comportamento, focus, Invio e barra spaziatrice, che poi va scritto a mano.

Controllare il contrasto sui token e non sugli stili calcolati. Il bottone Silenzia insegna che la cascata può accostare due colori che nessuno ha mai previsto insieme.

Affidarsi solo a un verificatore automatico. Trova i nomi mancanti, non quelli sbagliati, e non sa se l'ordine delle frecce ha senso.

## Laboratorio

`laboratori/16-contrasto-focus/` chiede la formula del contrasto, un controllo su una lista di coppie, lo spostamento del focus con i tasti e la matrice dei `tabIndex`. L'ultimo esercizio contiene un caso che la tappa 9 non incontra: se la griglia perde una riga mentre il focus è lì, una fermata deve restare. Dalla cartella `corso/`, in PowerShell:

```powershell
node --test laboratori/16-contrasto-focus/prova.test.mjs
$env:SOLUZIONE=1; node --test laboratori/16-contrasto-focus/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Attenzione al tratto lineare della curva: con colori medi non si nota, con quasi neri sì.

## Domande di verifica

1. Perché il verde pesa 0,7152 e il blu 0,0722?

<details><summary>Risposta</summary>

Perché la luminanza misura la luminosità percepita, e l'occhio è molto più sensibile al verde. Due colori con gli stessi numeri esadecimali scambiati fra canali possono avere contrasti lontanissimi.

</details>

2. Un'icona decorativa accanto a un testo ha contrasto 2:1. È un errore?

<details><summary>Risposta</summary>

No, se è davvero decorativa: la stessa informazione è nel testo. Diventa un errore se l'icona è l'unico segno di un comando o di uno stato.

</details>

3. Con `tabIndex={-1}` una cella può ricevere il focus?

<details><summary>Risposta</summary>

Sì, con un clic o con `focus()` chiamato da codice. Non viene raggiunta da Tab. È la combinazione che rende possibile il focus itinerante.

</details>

4. Quale luminanza minima deve avere un bordo per raggiungere 3:1 sul pannello, che ha luminanza 0,0423?

<details><summary>Risposta</summary>

Da (L + 0,05) / (0,0423 + 0,05) = 3 si ricava L = 0,227. `--profilo` ha 0,091, `--bordo-comando` 0,319.

</details>

5. Perché il bottone principale cambia testo da Avvia a Ferma invece di usare `aria-pressed`?

<details><summary>Risposta</summary>

Perché il nome dice già che cosa accadrà premendo. Aggiungere uno stato premuto creerebbe l'ambiguità "Ferma, premuto". Si sceglie uno dei due modi, nome che cambia o nome fisso con stato.

</details>

## Limite e passo successivo

Un limite va dichiarato. La griglia ha `role="group"`, un ruolo neutro. I lettori di schermo per Windows in modalità di lettura usano le frecce per sé, e un gruppo di bottoni può non bastare a farli passare in modalità di interazione; i passi restano raggiungibili uno per uno, ma il movimento a frecce potrebbe non arrivare alla pagina. Il ruolo `grid` descriverebbe meglio l'intenzione e richiederebbe righe e celle dichiarate. Non ho provato con un lettore vero, e senza quella prova sarebbe un'ipotesi scambiata per una correzione.

Le parole "prova" e "misura" sono comparse spesso. Il [modulo 17](17-prove-misure-prestazioni.md) chiede quanto valgono: che cosa dimostra una prova verde, e che cosa dice un numero.

## Fonti

- [W3C, WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [W3C, WCAG 2.2, definizione di luminanza relativa](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance)
- [W3C, Understanding 2.5.3 Label in Name](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html)
- [W3C, ARIA Authoring Practices, interfaccia da tastiera](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/)
- [MDN, scroll-padding](https://developer.mozilla.org/en-US/docs/Web/CSS/scroll-padding)
- [MDN, prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)
- [MDN, forced-colors](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors)

[^wcag]: Web Content Accessibility Guidelines, le linee guida del W3C per l'accessibilità dei contenuti web.
[^aa]: I livelli di conformità sono A, AA e AAA, dal meno al più esigente. AA è quello richiesto di norma.
