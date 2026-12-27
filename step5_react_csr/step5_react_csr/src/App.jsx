/*
 * src/App.jsx
 *
 * Componente radice dell'applicazione.
 * Usa il custom hook useSequencer per tutto lo stato e la logica.
 * Distribuisce stato e callback ai componenti figli via props.
 *
 * ARCHITETTURA REACT — differenza fondamentale dagli step precedenti:
 *
 * Step 0-4:  una funzione _render() imperativa che leggeva stato globale
 *            e modificava il DOM direttamente con classList.toggle.
 *            Il developer descriveva COME aggiornare il DOM.
 *
 * Step 5:    il componente descrive COSA mostrare dato lo stato corrente.
 *            React decide COME aggiornare il DOM (Virtual DOM diff).
 *            Il developer non tocca mai il DOM direttamente.
 *
 * JSX: sintassi che trasforma <StepButton active={...} /> in
 *      React.createElement(StepButton, { active: ... })
 *      È zucchero sintattico compilato da Babel/Vite.
 *
 * REGOLA FONDAMENTALE DI CSR:
 * Tutto gira nel browser. L'HTML iniziale è una shell vuota.
 * Il bundle JavaScript contiene React + applicazione + eventuali librerie.
 * Fino a quando il bundle non è scaricato e React non ha eseguito,
 * l'utente vede una pagina bianca.
 * Questo è il limite che SSR risolve (Step 6).
 */

import { INSTRUMENT_NAMES, STEP_COUNT, GROUP_SIZE } from './config.js';
import { useSequencer } from './hooks/useSequencer.js';
import StepButton   from './components/StepButton.jsx';
import TuneChannel  from './components/TuneChannel.jsx';
import Oscilloscope from './components/Oscilloscope.jsx';

export default function App() {
  const {
    steps, soundTypes, activeIndex, playing, muted, bpm,
    toggleStep, toggleMute, togglePlay, cycleSoundType, handleBpmChange
  } = useSequencer();

  /* ── JSX: descrizione dichiarativa della UI ─────────────────────────── */
  return (
    <>
      <header className="page-header">
        <h1>Drum Machine</h1>
        <div className="epoch">
          Refactoring #5 &nbsp;—&nbsp; React CSR · Virtual DOM · Hooks &nbsp;·&nbsp; 2016–2019
        </div>
      </header>

      <div className="drum-machine">

        {/* Riga controlli */}
        <div className="controls">
          <div className="controls-left">
            <button
              className={`mute-btn${muted ? ' muted' : ''}`}
              onClick={toggleMute}
              title="Toggle mute"
            >
              {muted ? '🔇' : '🔊'}
            </button>

            <button
              className={`play-btn${playing ? ' playing' : ''}`}
              onClick={togglePlay}
            >
              {playing ? '■ Stop' : '▶ Play'}
            </button>

            <span className="ctrl-label">BPM</span>
            <input
              type="range"
              className="bpm-range"
              min={60} max={200} step={1}
              value={bpm}
              onChange={e => handleBpmChange(e.target.value)}
            />
            <span className="bpm-val">{bpm}</span>
          </div>
          <span className="step-display">
            {playing ? `step ${String(activeIndex + 1).padStart(2, '0')}` : 'step —'}
          </span>
        </div>

        {/* Barra canali strumentali */}
        <div className="tunes">
          {INSTRUMENT_NAMES.map((name, i) => (
            <TuneChannel
              key={i}
              index={i}
              name={soundTypes[i].toUpperCase()}
              active={i === activeIndex && playing}
              onCycle={cycleSoundType}
            />
          ))}
        </div>

        {/* Step buttons:
            React renderizza SOLO i bottoni le cui props sono cambiate.
            Nessun querySelectorAll, nessun forEach: Virtual DOM diff. */}
        <div className="bar">
          {Array.from({ length: STEP_COUNT }, (_, i) => {
            const isGroupStart = i > 0 && i % GROUP_SIZE === 0;
            return (
              <>
                {isGroupStart && <div key={`sep-${i}`} className="sep" />}
                <StepButton
                  key={i}
                  index={i}
                  active={i === activeIndex}
                  on={steps[i]}
                  onClick={() => toggleStep(i)}
                />
              </>
            );
          })}
        </div>

        <Oscilloscope />

        <div className="status">
          <span>
            <span className={`status-led${playing ? ' active' : ''}`} />
            Web Audio API
          </span>
          <span>
            {playing
              ? `Playing at ${bpm} BPM`
              : 'Click play to start'}
          </span>
          <span>React CSR · Virtual DOM · No SSR</span>
        </div>
      </div>

      <div className="info-panel">
        <div className="info-title">
          Architettura — React CSR (Client-Side Rendering)
        </div>
        Lo stato vive in <code>useSequencer()</code> come variabili <code>useState</code> locali al componente.
        Il Virtual DOM confronta l'albero precedente con quello nuovo e aggiorna solo i nodi cambiati —
        niente più <code>querySelectorAll</code> O(n) ad ogni tick.
        L'HTML iniziale è una shell vuota: tutto viene costruito nel browser
        dopo che il bundle JavaScript è scaricato.
        Questo è il limite del CSR che SSR risolve.
      </div>
    </>
  );
}
