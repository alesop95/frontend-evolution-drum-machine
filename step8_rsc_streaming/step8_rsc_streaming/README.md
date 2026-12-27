# Drum Machine — Step 8: React Server Components + Streaming (2023–2026)

## Come avviare

```bash
npm install
npm run dev      # sviluppo → http://localhost:3000
npm run build && npm start   # produzione
```

## Architettura RSC

```
app/
  layout.jsx              ← Server Component
  page.jsx                ← Server Component con Suspense boundaries
components/
  PresetsPanel.jsx        ← Server Component (dati passati come props)
  PresetButton.jsx        ← 'use client' — solo per onClick
  BuildInfo.jsx           ← Server Component puro (zero JS client)
  DrumMachineClient.jsx   ← 'use client' — logica interattiva
config.js
audio.js                  ← solo browser, importato da DrumMachineClient
```

## Il modello mentale RSC

```
Server Component                    Client Component
──────────────────                  ──────────────────
Gira sul server                     Gira su server + client
Nessun JS nel bundle client         Incluso nel bundle JS
async/await diretto                 useState, useEffect
Accede a DB, file system            AudioContext, DOM API
Non può: onClick, useState          Può fare tutto
Passa dati come props               Riceve props serializzate
```

## Streaming con Suspense

```jsx
<Suspense fallback={<div>Loading...</div>}>
  <SlowComponent/>   {/* fetcha dati lentamente */}
</Suspense>
```

Il server invia subito la shell della pagina.
Quando `SlowComponent` completa il fetch, invia il chunk
aggiuntivo sulla stessa connessione HTTP (Transfer-Encoding: chunked).
Il browser inserisce il chunk nel DOM senza ricaricare la pagina.

## Confronto con gli step precedenti

| Step | Rendering | JS Bundle | Hydration | Streaming |
|------|-----------|-----------|-----------|-----------|
| 5 CSR | Client | React + App | createRoot | No |
| 6 SSR | Server per req | React + App | hydrateRoot | No |
| 7 SSG | Build time | React + Client | hydrateRoot | No |
| 8 RSC | Server + Suspense | Solo Client Components | Parziale | Sì |

## Il limite finale

RSC risolve il bundle size per i componenti statici e abilita lo streaming,
ma introduce complessità: il confine server/client va gestito consapevolmente,
i Server Actions (mutation lato server) aggiungono una nuova categoria di codice,
e il debug di componenti che girano in due ambienti diversi richiede strumenti nuovi.
