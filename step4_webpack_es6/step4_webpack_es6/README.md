# Drum Machine — Step 4: Webpack + ES6 Modules + Babel (2015–2017)

## Come aprire

Il file `dist/bundle.js` è già compilato: aprire `index.html` nel browser.

Per sviluppo con HMR (Hot Module Replacement):

```bash
npm install
npm run dev      # → http://localhost:8080 con HMR istantaneo
```

Per produzione:

```bash
npm run build    # bundle minificato con tree shaking in dist/
```

Per eseguire i test:

```bash
node test/model.test.js
# → 7 passed, 0 failed
```

## Struttura

```
src/
  index.js           — import { init } from './modules/ui.js'
  modules/
    config.js        — export const STEP_COUNT = 16 (named exports)
    model.js         — class DrumModel { ... } export default new DrumModel()
    audio.js         — class AudioEngine { ... } export default new AudioEngine()
    ui.js            — export const init = () => {...}
webpack.config.js    — entry, output, babel-loader, devServer.hot
dist/
  bundle.js          — già compilato
```

## Differenze da Step 3

Sintassi ES6 nativa: `import`/`export` statici invece di `require()`/`module.exports`.
Classi ES6 con getter/setter per Model e AudioEngine.
Arrow functions, template literals, destructuring, spread operator, const/let.
`import` statico abilita tree shaking: Webpack rimuove export non usati dal bundle.
HMR: modifiche al sorgente si riflettono nel browser senza ricaricare la pagina.

## Limite

Model come singleton esportato: stato globale condiviso da tutta l'app.
`_render()` ancora O(n): querySelectorAll percorre tutti gli step ad ogni tick.
