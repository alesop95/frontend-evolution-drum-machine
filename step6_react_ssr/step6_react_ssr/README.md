# Drum Machine — Step 6: React SSR + Hydration (2017–2020)

## Come avviare

```bash
npm install
npm run dev
```

Apri http://localhost:3000

## Cosa osservare

1. **View Source** nel browser: l'HTML contiene già la drum machine completa — non una shell vuota.
2. **Network tab**: la prima risposta HTTP è HTML pieno (non `<div id="root"></div>`).
3. **Disabilita JavaScript** nelle DevTools: la drum machine appare comunque (non interattiva).
4. Riabilita JavaScript: React esegue `hydrateRoot()` e adotta l'HTML senza ricostruire il DOM.

## Struttura del progetto

```
src/
  App.jsx             — componente isomorfico (server + client)
  entry-server.jsx    — entry point Node.js: renderToString()
  entry-client.jsx    — entry point browser: hydrateRoot()
  config.js
  audio.js            — solo browser (importato da entry-client)
  hooks/
    useSequencer.js   — solo browser
    useOscilloscope.js
  components/
    StepButton.jsx
    TuneChannel.jsx
    Oscilloscope.jsx
server/
  dev-server.js       — Express + Vite middleware
index.html            — template con <!--ssr-outlet--> e <!--ssr-state-->
```

## Differenza rispetto a Step 5 (CSR)

| Metrica | CSR (Step 5) | SSR (Step 6) |
|---------|-------------|--------------|
| HTML iniziale | `<div id="root"></div>` | HTML completo |
| FCP | Dopo download JS (~150KB) | Immediato |
| TTI | = FCP | FCP + tempo hydration |
| SEO | Crawler vede pagina vuota | Crawler vede contenuto |
| Server richiesto | No (file statici) | Sì (Node.js Express) |

## Il costo dell'hydration

SSR introduce un nuovo costo: il gap tra FCP (il browser mostra HTML) e TTI
(React ha completato hydrateRoot e l'app è interattiva). Durante questo gap
l'utente vede una pagina visivamente completa ma non cliccabile.
Con bundle grandi questo gap può essere percepibile.
Next.js (Step 7) e i React Server Components (Step 8) affrontano questo problema.
