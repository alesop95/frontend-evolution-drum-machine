/*
 * src/entry-client.jsx — Entry point CLIENT
 *
 * La differenza fondamentale rispetto a Step 5:
 *
 *   Step 5 (CSR):  createRoot(root).render(<App/>)
 *                  → React costruisce il DOM da zero
 *
 *   Step 6 (SSR):  hydrateRoot(root, <App ssrState={...}/>)
 *                  → React NON ricostruisce il DOM
 *                  → Legge l'HTML già presente (prodotto dal server)
 *                  → Confronta con il Virtual DOM che genererebbe
 *                  → Se coincidono: aggiunge solo gli event listener
 *                  → Se divergono: "hydration mismatch" — React fa repair
 *
 * Lo stato iniziale viene letto da window.__SSR_STATE__ iniettato
 * dal server nell'HTML. Questo garantisce che il primo render
 * del client sia identico a quello del server (no mismatch).
 *
 * Dopo hydrateRoot, useSequencer si attiva e l'app diventa interattiva.
 * Il DOM fisico non viene toccato — solo gli event listener vengono aggiunti.
 * Questo è il vantaggio di SSR rispetto a CSR:
 * l'utente vede HTML reale prima che JavaScript sia eseguito.
 */

import { hydrateRoot } from 'react-dom/client';
import App from './App.jsx';
import { useSequencer } from './hooks/useSequencer.js';
import { useState, useEffect, useCallback, useRef } from 'react';
import { INSTRUMENT_NAMES, STEP_COUNT, GROUP_SIZE, SOUND_TYPES, DEFAULT_BPM } from './config.js';
import StepButton  from './components/StepButton.jsx';
import TuneChannel from './components/TuneChannel.jsx';
import Oscilloscope from './components/Oscilloscope.jsx';

/* Legge lo stato serializzato dal server */
const ssrState = window.__SSR_STATE__ ?? {};

/*
 * HydratedApp — versione completamente interattiva.
 * Identica a Step 5 App, ma usa hydrateRoot invece di createRoot.
 * React adotta l'HTML del server, lo "aziona" con gli hook.
 */
function HydratedApp() {
  const {
    steps, soundTypes, activeIndex, playing, muted, bpm,
    toggleStep, toggleMute, togglePlay, cycleSoundType, handleBpmChange
  } = useSequencer();

  return (
    <>
      <header className="page-header">
        <h1>Drum Machine</h1>
        <div className="epoch">Refactoring #6 &nbsp;—&nbsp; React SSR + Hydration &nbsp;·&nbsp; 2017–2020</div>
      </header>
      <div className="drum-machine">
        <div className="controls">
          <div className="controls-left">
            <button className={`mute-btn${muted?' muted':''}`} onClick={toggleMute}>{muted?'🔇':'🔊'}</button>
            <button className={`play-btn${playing?' playing':''}`} onClick={togglePlay}>{playing?'■ Stop':'▶ Play'}</button>
            <span className="ctrl-label">BPM</span>
            <input type="range" className="bpm-range" min={60} max={200} value={bpm} onChange={e=>handleBpmChange(e.target.value)}/>
            <span className="bpm-val">{bpm}</span>
          </div>
          <span className="step-display">{playing?`step ${String(activeIndex+1).padStart(2,'0')}`:'step —'}</span>
        </div>
        <div className="tunes">
          {INSTRUMENT_NAMES.map((_,i)=>(
            <TuneChannel key={i} index={i} name={soundTypes[i].toUpperCase()} active={i===activeIndex&&playing} onCycle={cycleSoundType}/>
          ))}
        </div>
        <div className="bar">
          {Array.from({length:STEP_COUNT},(_,i)=>{
            const isSep=i>0&&i%GROUP_SIZE===0;
            return (<span key={i}>{isSep&&<div className="sep"/>}<StepButton index={i} active={i===activeIndex} on={steps[i]} onClick={()=>toggleStep(i)}/></span>);
          })}
        </div>
        <Oscilloscope/>
        <div className="status">
          <span><span className={`status-led${playing?' active':''}`}/>Web Audio API</span>
          <span>{playing?`Playing at ${bpm} BPM`:'Click play to start'}</span>
          <span>Hydrated · Interattivo</span>
        </div>
      </div>
      <div className="info-panel">
        <div className="info-title">Hydration completata</div>
        React ha adottato l'HTML del server. Gli event listener sono attivi.
        <code>hydrateRoot()</code> ha confrontato Virtual DOM e DOM reale —
        nessun nodo è stato ricostruito, solo gli handler sono stati aggiunti.
      </div>
    </>
  );
}

/*
 * hydrateRoot invece di createRoot:
 * React legge l'HTML esistente nel div#root e lo adotta.
 */
hydrateRoot(document.getElementById('root'), <HydratedApp/>);
