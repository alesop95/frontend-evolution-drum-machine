/*
 * app/page.jsx — Pagina SSG (Server Component)
 *
 * STATIC SITE GENERATION (SSG):
 * Questa pagina viene eseguita una sola volta durante `next build`.
 * Il risultato è un file HTML statico in /out/index.html.
 * A runtime (quando un utente richiede la pagina) non viene eseguito
 * nessun codice server: il CDN serve direttamente l'HTML pre-costruito.
 *
 * COME FUNZIONA NELLA PRATICA:
 * 1. next build esegue questo componente in Node.js
 * 2. Produce HTML + JSON serializzato
 * 3. Il risultato viene salvato come file statico
 * 4. Il bundle JS client viene scaricato e React idrata la pagina
 *
 * DIFFERENZA DA SSR (Step 6):
 *   SSR: ogni richiesta → il server esegue React → HTML
 *   SSG: build time  → il server esegue React → HTML statico
 *   ISR: come SSG, ma l'HTML viene rigenerato periodicamente in background
 *
 * In questo componente potremmo fare fetch() di dati da un'API
 * o leggere da un database — la richiesta avviene una sola volta al build,
 * non ad ogni visita dell'utente.
 */

import DrumMachineClient from '../components/DrumMachineClient.jsx';

/*
 * Simulazione di dati "fetchati a build time".
 * In un'applicazione reale qui ci sarebbe:
 *   const data = await fetch('https://api.example.com/presets');
 *   const presets = await data.json();
 * Il fetch avviene una volta al build, non per ogni utente.
 */
async function getBuildTimeData() {
  return {
    buildTime: new Date().toISOString(),
    defaultPattern: [0, 4, 8, 12, 2, 6, 10, 14],
    defaultBpm: 120,
    presets: [
      { name: 'Classic',   pattern: [0,4,8,12,2,6,10,14] },
      { name: 'Upbeat',    pattern: [0,2,4,6,8,10,12,14] },
      { name: 'Half-time', pattern: [0,8,4,12] },
    ],
  };
}

export default async function HomePage() {
  /*
   * Questa chiamata avviene a BUILD TIME, non a runtime.
   * async/await in un Server Component è completamente supportato —
   * una delle novità più impattanti di Next.js App Router.
   */
  const data = await getBuildTimeData();

  return (
    <main>
      <header className="page-header">
        <h1>Drum Machine</h1>
        <div className="epoch">
          Refactoring #7 &nbsp;—&nbsp; Next.js SSG + ISR &nbsp;·&nbsp; 2020–2022
        </div>
        <div className="build-badge">
          Built at: {data.buildTime.slice(0,19).replace('T',' ')} UTC
        </div>
      </header>

      {/*
        DrumMachineClient è un Client Component ('use client').
        La parte interattiva (useState, useEffect, AudioContext) vive qui.
        Il Server Component (questa pagina) non include JavaScript per
        la logica della drum machine: passa solo i dati iniziali come props.
      */}
      <DrumMachineClient
        defaultPattern={data.defaultPattern}
        defaultBpm={data.defaultBpm}
        presets={data.presets}
      />

      <div className="info-panel">
        <div className="info-title">
          Architettura — Next.js SSG + ISR
        </div>
        <p>
          Questa pagina è stata generata a <strong>build time</strong> —
          non da un server in esecuzione. Next.js ha eseguito i Server Components
          una volta, prodotto HTML statico, e il CDN lo serve direttamente.
          <code>DrumMachineClient</code> è marcato con <code>&apos;use client&apos;</code>
          e viene idratato nel browser.
        </p>
        <p style={{marginTop:'8px'}}>
          Con <strong>ISR</strong> (Incremental Static Regeneration), aggiungendo
          <code>export const revalidate = 60</code> in questo file,
          Next.js rigenera l&apos;HTML in background ogni 60 secondi —
          combinando la velocità dell&apos;SSG con la freschezza dei dati dell&apos;SSR.
        </p>
      </div>
    </main>
  );
}

/*
 * ISR (Incremental Static Regeneration):
 * Decommentare questa riga per abilitare rigenerazione ogni 60 secondi.
 * Richiede di rimuovere output:'export' da next.config.js
 * perché ISR richiede un server Node.js in esecuzione.
 *
 * export const revalidate = 60;
 */
