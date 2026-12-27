# Drum Machine — Step 1: Module Pattern + IIFE (2010–2013)

## Come aprire

Aprire `index.html` direttamente nel browser. Nessuna dipendenza esterna.

## Struttura

```
index.html    — HTML shell, carica style.css e script.js
style.css     — identico a Step 0
script.js     — quattro moduli IIFE sotto il namespace DrumMachine.*
```

## Architettura

Il codice è organizzato in quattro IIFE (Immediately Invoked Function Expression)
sotto il namespace `DrumMachine`:

- `DrumMachine.Config`  — costanti, nessuna dipendenza
- `DrumMachine.Model`   — stato privato per closure, API pubblica via return {}
- `DrumMachine.Audio`   — Web Audio API incapsulata, trigger(soundType) come unica API
- `DrumMachine.UI`      — DOM construction, render(), Controller

Il tipo di suono per canale è ora nel Model (`cycleSoundType(i)`) invece che
hardcoded nel gruppo cromatico. Cliccare un'etichetta strumento cambia il suono.

## Differenza da Step 0

Le variabili di stato non sono più proprietà di `window`. Lo scope privato
è garantito dalla closure IIFE. `DrumMachine.Model` rimane una variabile globale
ma è un unico namespace invece di decine di variabili sparse.

## Limite

Dipendenze tra moduli implicite nell'ordine dei tag `<script>`: se script.js
venisse diviso in quattro file, l'ordine di caricamento sarebbe critico
e non dichiarato nel codice.
