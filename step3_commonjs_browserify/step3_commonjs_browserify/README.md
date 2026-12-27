# Drum Machine — Step 3: CommonJS + Browserify (2013–2015)

## Come aprire

Il file `dist/bundle.js` è già compilato: aprire `index.html` nel browser.

Per ricompilare dopo modifiche al sorgente:

```bash
npm install
npm run build    # browserify src/index.js -o dist/bundle.js
npm run watch    # modalità watch con watchify
```

Per eseguire i test unitari (senza browser):

```bash
node test/model.test.js
# → 9 passed, 0 failed
```

## Struttura

```
src/
  index.js           — entry point: var UI = require('./modules/ui')
  modules/
    config.js        — module.exports = {...}
    model.js         — var Config = require('./config')
    audio.js         — module.exports = {...}
    ui.js            — init(audioModule) con dependency injection
dist/
  bundle.js          — output Browserify (già compilato)
test/
  model.test.js      — test unitari Node.js con assert nativo
```

## Differenza da Step 2

Sintassi CommonJS: `require('./config')` invece di `define(['config'], ...)`.
Build step a compile time: Browserify risolve il grafo una volta e produce
un singolo file. I moduli sono testabili in Node.js senza browser.

`ui.js` riceve `audioModule` come parametro di `init()`: dependency injection
esplicita che permette di passare un mock nei test.

## Limite

Build step obbligatorio: modificare un file richiede rieseguire Browserify.
Nessun hot reload nativo (watchify ricompila ma ricarica la pagina intera).
