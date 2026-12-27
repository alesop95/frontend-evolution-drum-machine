/*
 * app/page.jsx — React Server Component con Suspense Streaming
 *
 * REACT SERVER COMPONENTS (RSC) — la novità architetturale del 2023:
 *
 * Nei passi precedenti la distinzione era:
 *   - Server: esegue React, produce HTML, lo invia
 *   - Client: scarica JS, idrata HTML, diventa interattivo
 *
 * Con RSC il modello cambia radicalmente:
 *   - I Server Components girano sul server MA il loro output non è HTML:
 *     è un formato serializzato chiamato RSC Payload (simile a JSON)
 *   - Il RSC Payload viene inviato al client e React lo usa per
 *     aggiornare l'albero dei componenti SENZA ricostruire il DOM
 *   - I Server Components non hanno JavaScript nel bundle client
 *     per definizione: il codice del componente non attraversa mai la rete
 *
 * STREAMING con Suspense:
 *   - Il server non aspetta che TUTTI i dati siano pronti prima di inviare
 *   - Invia subito la shell HTML + i componenti pronti
 *   - Quando un componente in <Suspense> completa il suo fetch,
 *     il server invia il chunk aggiuntivo via la stessa connessione HTTP
 *   - Il browser inserisce i chunk nel DOM man mano che arrivano
 *   - L'utente vede contenuto progressivo invece di una pagina bianca
 *     seguita da tutto in una volta
 */

import { Suspense } from 'react';
import DrumMachineClient  from '../components/DrumMachineClient.jsx';
import PresetsPanel       from '../components/PresetsPanel.jsx';
import BuildInfo          from '../components/BuildInfo.jsx';

/*
 * Simula un fetch lento (es. da un CMS o database).
 * In un'app reale: const presets = await db.query('SELECT * FROM presets')
 * Il componente che usa questi dati viene streamato quando sono pronti.
 */
async function fetchPresets() {
  await new Promise(r => setTimeout(r, 100)); // simula latenza DB
  return [
    { name: 'Classic',   pattern: [0,4,8,12,2,6,10,14] },
    { name: 'Upbeat',    pattern: [0,2,4,6,8,10,12,14] },
    { name: 'Half-time', pattern: [0,8,4,12] },
    { name: 'Four-four', pattern: [0,4,8,12] },
  ];
}

async function fetchBuildInfo() {
  await new Promise(r => setTimeout(r, 50));
  return {
    version:   '8.0.0',
    timestamp: new Date().toISOString(),
    strategy:  'RSC + Streaming',
  };
}

/*
 * PresetsLoader e BuildInfoLoader sono Server Components asincroni.
 * Sono avvolti in <Suspense>: il server li invia in streaming
 * quando il loro fetch completa, senza bloccare il resto della pagina.
 */
async function PresetsLoader() {
  const presets = await fetchPresets();
  return <PresetsPanel presets={presets}/>;
}

async function BuildInfoLoader() {
  const info = await fetchBuildInfo();
  return <BuildInfo info={info}/>;
}

export default function HomePage() {
  /*
   * Questo componente è sincrono: si renderizza immediatamente.
   * I componenti asincroni dentro <Suspense> vengono streamati dopo.
   * L'utente vede subito la shell della drum machine,
   * poi i preset e le info di build appaiono man mano.
   */
  return (
    <main>
      <header className="page-header">
        <h1>Drum Machine</h1>
        <div className="epoch">
          Refactoring #8 &nbsp;—&nbsp; RSC + Streaming &nbsp;·&nbsp; 2023–2026
        </div>

        {/*
          Suspense con fallback: mentre BuildInfoLoader fetcha i dati,
          mostra il placeholder. Quando i dati arrivano, React sostituisce
          il fallback con il componente reale via streaming.
        */}
        <Suspense fallback={<div className="build-badge">Caricamento info...</div>}>
          <BuildInfoLoader/>
        </Suspense>
      </header>

      {/*
        DrumMachineClient è un Client Component ('use client').
        Si idratea subito — non aspetta i preset.
        I preset arrivano in streaming e vengono passati dopo.
      */}
      <DrumMachineClient defaultPattern={[0,4,8,12,2,6,10,14]} defaultBpm={120}>

        {/*
          PresetsLoader è un Server Component in <Suspense>.
          Viene streamato quando il fetch completa (100ms simulati).
          Mentre aspetta, il placeholder "Caricamento preset..." è visibile.
          La drum machine è già interattiva in questo lasso di tempo.
        */}
        <Suspense fallback={<div className="preset-loading">Caricamento preset...</div>}>
          <PresetsLoader/>
        </Suspense>

      </DrumMachineClient>

      <div className="info-panel">
        <div className="info-title">Architettura — RSC + Streaming (2023–2026)</div>
        <p>
          <strong>Server Components</strong>: il codice di <code>page.jsx</code>,
          <code>PresetsLoader</code> e <code>BuildInfoLoader</code> non è mai inviato
          al browser. Solo il loro output (RSC Payload) attraversa la rete.
        </p>
        <p style={{marginTop:'8px'}}>
          <strong>Streaming</strong>: i componenti in <code>&lt;Suspense&gt;</code>
          vengono inviati progressivamente. La shell è visibile subito;
          i dati lenti arrivano chunk per chunk sulla stessa connessione HTTP.
        </p>
        <p style={{marginTop:'8px'}}>
          <strong>Zero hydration per il Server</strong>: <code>PresetsPanel</code>
          e <code>BuildInfo</code> sono Server Components — nessun evento da
          registrare, nessun JavaScript client necessario per loro.
        </p>
      </div>
    </main>
  );
}
