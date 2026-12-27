# Drum Machine — Step 0: Vanilla HTML/CSS/JavaScript (2008–2012)

## Come aprire

Aprire `index.html` direttamente nel browser. Non richiede nessun server,
nessun tool di build, nessuna dipendenza esterna.

## Struttura

```
index.html    — struttura HTML della drum machine
style.css     — presentazione: layout flex, posizionamento, classi di stato
script.js     — comportamento: DOM manipulation, MVC pattern, Web Audio API
```

## Architettura

Lo stato dell'applicazione vive in variabili globali dichiarate con `var`
al livello superiore di script.js. Il pattern MVC è informale: `selectedSteps[]`
e `activeStepIndex` sono il Model; `render()` è la View; `clock()` e
`clickOnStep()` sono il Controller. La regola è: ogni modifica al Model
chiama `render()`.

`render()` percorre tutti i 16 step con `querySelectorAll('.step').forEach()`
ad ogni tick del clock — O(n) sul numero di elementi.

## Limite

Variabili globali accessibili da qualunque script. Nessun isolamento di scope.
`render()` O(n): aggiorna tutti gli step anche se ne cambia uno solo.
