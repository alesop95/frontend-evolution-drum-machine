/*
 * src/App.jsx — Componente isomorfico (gira su server E client)
 *
 * La regola fondamentale dell'isomorfismo React:
 *   - Il componente NON può assumere di essere nel browser
 *   - window, document, AudioContext non esistono in Node.js
 *   - useEffect NON gira mai sul server (React lo omette durante SSR)
 *   - Solo il markup JSX viene serializzato in HTML dal server
 *
 * L'interattività arriva dopo hydration, tramite entry-client.jsx.
 */
import { INSTRUMENT_NAMES, STEP_COUNT, GROUP_SIZE } from './config.js';
import StepButton  from './components/StepButton.jsx';
import TuneChannel from './components/TuneChannel.jsx';

export default function App({ ssrState = {} }) {
  const {
    steps      = Array(STEP_COUNT).fill(false).map((_,i)=>[0,4,8,12,2,6,10,14].includes(i)),
    soundTypes = INSTRUMENT_NAMES.map((_,i)=>['kick','snare','hat','clap'][Math.floor(i/GROUP_SIZE)]??'perc'),
    bpm        = 120,
  } = ssrState;

  return (
    <>
      <header className="page-header">
        <h1>Drum Machine</h1>
        <div className="epoch">
          Refactoring #6 &nbsp;—&nbsp; React SSR + Hydration &nbsp;·&nbsp; 2017–2020
        </div>
      </header>
      <div className="drum-machine">
        <div className="controls">
          <div className="controls-left">
            <button className="mute-btn" id="mute-btn">🔊</button>
            <button className="play-btn" id="play-btn">▶ Play</button>
            <span className="ctrl-label">BPM</span>
            <input type="range" className="bpm-range" id="bpm-range" min={60} max={200} defaultValue={bpm}/>
            <span className="bpm-val" id="bpm-val">{bpm}</span>
          </div>
          <span className="step-display" id="step-display">step —</span>
        </div>

        <div className="tunes">
          {INSTRUMENT_NAMES.map((_,i) => (
            <TuneChannel key={i} index={i}
              name={soundTypes[i].toUpperCase()}
              active={false}
              onCycle={()=>{}}
            />
          ))}
        </div>

        <div className="bar">
          {Array.from({length:STEP_COUNT},(_,i) => {
            const isSep = i>0 && i%GROUP_SIZE===0;
            return (
              <span key={i}>
                {isSep && <div className="sep"/>}
                <StepButton index={i} active={false} on={steps[i]} onClick={()=>{}}/>
              </span>
            );
          })}
        </div>

        <div className="osc-wrap">
          <span className="osc-label">Oscilloscope</span>
          <canvas className="oscilloscope" id="oscilloscope"/>
        </div>

        <div className="status">
          <span><span className="status-led" id="audio-led"/>Web Audio API</span>
          <span id="status-msg">HTML dal server — in attesa di hydration</span>
          <span>React SSR · Hydration</span>
        </div>
      </div>

      <div className="info-panel">
        <div className="info-title">Architettura — React SSR + Hydration</div>
        Il server ha eseguito <code>renderToString(&lt;App/&gt;)</code> e inviato HTML completo.
        Il browser mostra subito il contenuto (<strong>FCP veloce</strong>) mentre il bundle JS viene scaricato.
        Quando React carica, <code>hydrateRoot()</code> adotta l'HTML esistente senza ricostruire il DOM.
        Il gap tra FCP e TTI è il costo dell'hydration.
      </div>
    </>
  );
}
