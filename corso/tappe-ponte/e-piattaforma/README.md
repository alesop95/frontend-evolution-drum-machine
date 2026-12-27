# Drum machine - Ponte E: la piattaforma, senza librerie (2026)

La macchina della tappa 0 riscritta con HTML, CSS e JavaScript di oggi. Nessuna libreria, nessuna build, nessuna installazione: i file che leggi sono quelli che il browser esegue. Il modulo che la spiega è `corso/moduli/27-piattaforma-nativa.md`.

## Come avviare

Da questa cartella, con Node 22 o successivo:

```powershell
node servi.mjs
```

Poi si apre `http://localhost:5315`. Va bene qualunque server statico; non va bene il doppio clic su `index.html`, perché da `file://` il browser non carica i moduli (la pagina lo dice).

```powershell
node --test
```

## Struttura

```
index.html            struttura, import map, elenco dei moduli da precaricare
style.css             identico alla tappa 0
aggiunte.css          annullamento dello stile dei bottoni, contorno del focus
js/avvio.js           registra l'elemento e il service worker
js/elemento.js        <drum-machine>: collega stato, DOM e motore
js/stato.js           il modello, un EventTarget con campi privati
js/motore.js          orologio audio, finestra di pianificazione
js/pianificatore.js   funzione pura: quali colpi cadono nella finestra
js/sintesi.js         i suoni della tappa 0
js/oscilloscopio.js   il disegno dell'onda
sw.js                 copia per l'uso senza rete, con versione
servi.mjs             server statico per lo sviluppo
```

## Dopo una modifica

Il service worker serve la copia salvata, quindi una modifica non si vede ricaricando. Durante il lavoro spunta "Bypass for network" nel pannello Application, sezione Service workers, degli strumenti di sviluppo. Prima di pubblicare esegui `node --test`: se il contenuto è cambiato, la prova stampa la nuova `VERSIONE` da scrivere in `sw.js`.

I tipi sono commenti JSDoc. Un editor basato su TypeScript li controlla da solo leggendo `jsconfig.json`; da terminale basta un `tsc` qualsiasi, versione 5.5 o successiva: `tsc -p jsconfig.json`.
