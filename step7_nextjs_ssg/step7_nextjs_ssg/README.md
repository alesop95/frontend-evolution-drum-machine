# Drum Machine — Step 7: Next.js SSG + ISR (2020–2022)

## Come avviare

```bash
npm install
npm run dev      # sviluppo con HMR → http://localhost:3000
npm run build    # genera HTML statico in /out
```

## Struttura Next.js App Router

```
app/
  layout.jsx          ← Server Component: struttura HTML globale
  page.jsx            ← Server Component: dati a build time, async/await
  globals.css
components/
  DrumMachineClient.jsx  ← 'use client': interattività, useState, AudioContext
config.js
audio.js               ← solo browser, importato da DrumMachineClient
```

## SSG vs ISR

### SSG (questo esempio)
- `next build` esegue `page.jsx` una sola volta
- Produce `/out/index.html` — file statico deployabile su CDN
- Nessun server Node.js a runtime
- Dati sempre quelli del momento del build

### ISR (Incremental Static Regeneration)
Per abilitare ISR, modificare due file:

**next.config.js**: rimuovere `output: 'export'`

**app/page.jsx**: aggiungere in cima al file:
```js
export const revalidate = 60; // rigenera ogni 60 secondi
```

Con ISR Next.js serve l'HTML statico pre-esistente,
ma in background rigenera la pagina ogni 60 secondi.
La prima visita dopo la scadenza riceve ancora la versione vecchia
mentre la nuova viene costruita — "stale-while-revalidate".

## Confronto con Step 6 (SSR custom)

| Aspetto | SSR custom (Step 6) | Next.js SSG (Step 7) |
|---------|--------------------|--------------------|
| HTML generato | Per ogni richiesta | Una volta al build |
| Server richiesto | Sì, sempre | No (SSG puro) |
| Freschezza dati | Sempre aggiornati | Quelli del build |
| CDN deployable | No | Sì |
| Complessità infra | Alta | Minima |
| ISR | Manuale | `export const revalidate` |
| Bundle JS client | Tutto | Solo Client Components |
