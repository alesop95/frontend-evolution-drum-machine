# Drum Machine — Step 5: React CSR — Virtual DOM + Hooks (2016–2019)

## Come avviare

```bash
npm install
npm run dev      # → http://localhost:5173 (Vite HMR istantaneo)
npm run build    # bundle di produzione in dist/
```

## Struttura

```
src/
  main.jsx            — ReactDOM.createRoot(root).render(<App/>)
  App.jsx             — componente radice, usa useSequencer()
  config.js           — costanti
  audio.js            — singleton AudioEngine (fuori dall'albero React)
  hooks/
    useSequencer.js   — custom hook: stato sequencer, clock, mute, BPM
    useOscilloscope.js — custom hook: canvas + requestAnimationFrame
  components/
    StepButton.jsx    — React.memo: re-render solo se props cambiano
    TuneChannel.jsx   — LED + label + knob
    Oscilloscope.jsx  — wrapper del canvas
index.html            — <div id="root"></div> — HTML SHELL VUOTA
dist/                 — bundle già compilato (~150KB)
```

## Architettura

**CSR (Client-Side Rendering)**: l'HTML iniziale è una shell vuota.
React costruisce l'intera UI nel browser dopo aver scaricato il bundle JS.

**Virtual DOM**: React confronta l'albero precedente con quello nuovo.
Solo i nodi cambiati vengono aggiornati nel DOM reale — non più O(n).

**useState locale**: ogni istanza del componente ha il proprio stato isolato.
Due drum machine sulla stessa pagina funzionerebbero indipendentemente.

**useEffect con cleanup**: il clock setInterval viene cancellato automaticamente
al dismount del componente — nessun memory leak.

## Limite

FCP lento: l'utente vede una pagina bianca finché il bundle (~150KB) non
è scaricato e React non ha completato il primo render.
SEO: i crawler vedono `<div id="root"></div>` se non eseguono JavaScript.
