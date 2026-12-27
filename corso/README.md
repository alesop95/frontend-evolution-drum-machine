# Frontend Evolution, il corso

Una drum machine scritta sedici volte, in undici tappe e cinque ponti, da jQuery al 2026, per capire quale problema ha reso necessaria ogni tecnologia. Le tappe 0-8 sono il materiale di partenza e restano come sono, difetti compresi: ogni modulo dichiara che cosa correggere e perché. La tappa 9 è l'applicazione contemporanea scritta per il corso; la tappa 10 le aggiunge un server, un database e le rotte.

| Parte | Moduli | Tappe |
|---|---|---|
| I Fondamenta | 01-04 | 0 |
| II Moduli | 05-08 | 1-4 |
| III React e rendering | 09-13 | 5-8 |
| IV Progetto contemporaneo | 14-17 | 9 |
| V Dal client al sistema | 18-22 | 9 e 10 |
| VI Le tappe ponte | 23-27 | Ponti A-E |

Le tappe ponte, in `tappe-ponte/`, sono macchine complete che colmano i passaggi saltati dalle undici principali: jQuery, Backbone, React a classi con Redux, i segnali con Svelte 5, la piattaforma nativa senza build. Si studiano nell'ordine storico, seguendo il tracciato, oppure alla fine.

Le tappe 1, 3, 4 e 6, così come sono distribuite, non si aprono o non si avviano del tutto: `tappe-riparate/` ne contiene copie che funzionano, con l'elenco delle correzioni.

L'aspetto della drum machine non cambia con le tecnologie: tutte le tappe mostrano i colori e i tasti della tappa 0. Nelle tappe 1-8 lo fa un blocco aggiunto in coda ai fogli di stile, l'unica modifica al materiale di partenza. Il design system privato riguarda solo le pagine del corso.

[EVOLUZIONE.md](EVOLUZIONE.md) riassume il percorso in una pagina: epoche, limiti superati, costi, pesi misurati. Nel sito è `evoluzione.html`.

## Da dove cominciare

Per leggere il corso e suonare tutte le macchine dallo stesso indirizzo, da questa cartella, dopo un primo `npm install`:

```powershell
npm run avvia
```

Poi apri `http://localhost:5200`: la vetrina, `macchine.html`, le mostra una alla volta, con tutti i file che le generano e il codice a confronto. La tappa 10 ha un server proprio, da avviare nella sua cartella con `npm install`, `npm run build` e `npm run avvia`.

Per leggere soltanto, dopo il primo avvio apri `sito/index.html` nel browser: funziona senza rete e senza server. I moduli sono in ordine e ciascuno dichiara i propri prerequisiti. Chi conosce già JavaScript può entrare dal modulo 05, chi conosce già React dal modulo 14, dopo aver risposto alle domande di verifica dei moduli saltati.

Un modulo si studia in quattro tempi: leggere, ripetere l'esperimento guidato sul codice della tappa, completare il laboratorio finché le prove passano, rispondere alle domande senza guardare. La soluzione del laboratorio si apre dopo, per confronto.

## Comandi

Da questa cartella, con Node 22 o successivo (la tappa 10 chiede Node 24).

```powershell
node --test laboratori/04-pianificatore-lookahead/prova.test.mjs
```

La prova parte rossa e diventa verde quando l'esercizio è completo. Per vedere passare la soluzione:

```powershell
$env:SOLUZIONE=1; node --test laboratori/04-pianificatore-lookahead/prova.test.mjs; Remove-Item Env:SOLUZIONE
```

Chi modifica il corso installa una volta le dipendenze con `npm install` e poi usa:

```powershell
npm run controlla
```

```powershell
npm run prove
```

```powershell
npm run costruisci
```

Il primo confronta i moduli con il contratto e ogni estratto di codice con il file da cui viene; il secondo esegue tutti i laboratori con e senza soluzione; il terzo rigenera `sito/`.

## Cartelle

| Cartella | Contenuto |
|---|---|
| `moduli/` | Il testo del corso, in Markdown: è la fonte |
| `laboratori/` | Esercizi, soluzioni e prove |
| `sito/` | Pagine generate, da non modificare a mano. Non è nel repository: nasce al primo avvio |
| `demo/` | Dimostrazioni interattive inserite nelle pagine |
| `tappe-riparate/` | Copie funzionanti delle tappe originali che non si avviano |
| `tappe-ponte/` | Le cinque macchine ponte, con sorgenti e prove |
| `vetrina/` | Copie già costruite delle tappe 5-8 per la vetrina |
| `misure/` | Pesi misurati delle build, con versioni e comandi |
| `EVOLUZIONE.md` | Il tracciato di tutte le tappe e dei ponti |
| `tema/` | Stile delle pagine del corso. `base.css` è l'aspetto neutro; se `.claude/craft-stile.json` nomina un design system installato sulla macchina, il generatore usa quello |
| `LETTURE.md` | Letture esterne ordinate per modulo, dalla raccolta React e Vite |
| `progetto-riferimento/` | Una soluzione di parte del progetto finale, da aprire dopo averci provato |
| `progetto-next/` | L'incremento 7 del progetto finale: la tappa 9 con Next, una pagina statica per ritmo |
| `fonti/` | Appunti e pagine consultati, con il loro esito |
| `strumenti/` | Generatore e controlli |
| `CONTRATTO.md` | Regole per scrivere e correggere i moduli |
