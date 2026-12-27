'use client';
/*
 * components/DrumMachineClient.jsx
 *
 * 'use client' è la direttiva che marca questo file come Client Component.
 * Tutto il codice in questo file viene incluso nel bundle JavaScript
 * inviato al browser e idratato con hydrateRoot.
 *
 * REGOLA FONDAMENTALE Next.js App Router:
 *   Server Components → zero JS nel bundle client → non possono usare
 *     useState, useEffect, event handler, browser API
 *   Client Components → inclusi nel bundle JS → possono usare tutto
 *
 * Il confine server/client è esplicito: 'use client' è la riga
 * che separa i due mondi. Tutto ciò che importa un Client Component
 * diventa automaticamente client-side.
 *
 * CONFRONTO CON SSR (Step 6):
 *   Step 6: tutto il componente App era isomorfico — girava sia sul
 *           server sia sul client. La separazione era implicita
 *           (basata su cosa veniva importato da entry-server vs entry-client).
 *
 *   Step 7: la separazione è ESPLICITA nel codice con 'use client'.
 *           Il Server Component (page.jsx) non include JS.
 *           Solo DrumMachineClient contribuisce al bundle.
 *           Il risultato: bundle client più piccolo → meno da scaricare → TTI minore.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import {
  STEP_COUNT, GROUP_SIZE, INSTRUMENT_NAMES,
  SOUND_TYPES, STEP_COLORS, DEFAULT_SOUND_BY_GROUP
} from '../config.js';

/* Audio singleton — importato solo dal client */
import Audio from '../audio.js';

const initSounds = () =>
  INSTRUMENT_NAMES.map((_,i) => DEFAULT_SOUND_BY_GROUP[Math.floor(i/GROUP_SIZE)] ?? 'perc');

export default function DrumMachineClient({ defaultPattern, defaultBpm, presets }) {
  const [steps,       setSteps]       = useState(() => {
    const s = Array(STEP_COUNT).fill(false);
    (defaultPattern ?? []).forEach(i => { s[i] = true; });
    return s;
  });
  const [soundTypes,  setSoundTypes]  = useState(initSounds);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [playing,     setPlaying]     = useState(false);
  const [muted,       setMuted]       = useState(false);
  const [bpm,         setBpm]         = useState(defaultBpm ?? 120);
  const backup   = useRef(Array(STEP_COUNT).fill(false));
  const timerRef = useRef(null);
  const stateRef = useRef({ steps, muted, soundTypes });
  useEffect(() => { stateRef.current = { steps, muted, soundTypes }; });

  const beatMs = useCallback(() => Math.round(60000 / bpm), [bpm]);

  useEffect(() => {
    if (!playing) { clearInterval(timerRef.current); setActiveIndex(-1); return; }
    const tick = () => setActiveIndex(prev => {
      const next = (prev + 1) % STEP_COUNT;
      const { steps: s, muted: m, soundTypes: st } = stateRef.current;
      if (!m && s[next]) Audio.trigger(st[next]);
      return next;
    });
    timerRef.current = setInterval(tick, beatMs());
    return () => clearInterval(timerRef.current);
  }, [playing, beatMs]);

  const toggleStep     = useCallback(i => { setSteps(p=>{const n=[...p];n[i]=!n[i];return n;}); Audio.trigger(soundTypes[i]); }, [soundTypes]);
  const toggleMute     = useCallback(()=>{ setMuted(p=>{if(!p){backup.current=[...steps];setSteps(Array(STEP_COUNT).fill(false));}else{setSteps([...backup.current]);backup.current=Array(STEP_COUNT).fill(false);}return !p;}); }, [steps]);
  const togglePlay     = useCallback(()=>setPlaying(p=>!p),[]);
  const cycleSound     = useCallback(i=>{ setSoundTypes(p=>{const n=[...p];n[i]=SOUND_TYPES[(SOUND_TYPES.indexOf(n[i])+1)%SOUND_TYPES.length];return n;}); },[]);
  const loadPreset     = useCallback(pattern => { const s=Array(STEP_COUNT).fill(false); pattern.forEach(i=>{s[i]=true;}); setSteps(s); },[]);

  return (
    <div className="drum-machine">
      {/* Preset buttons — dati ricevuti dal Server Component come props */}
      <div className="preset-bar">
        <span className="ctrl-label">Preset:</span>
        {(presets ?? []).map(p => (
          <button key={p.name} className="preset-btn" onClick={() => loadPreset(p.pattern)}>
            {p.name}
          </button>
        ))}
      </div>

      <div className="controls">
        <div className="controls-left">
          <button className={`mute-btn${muted?' muted':''}`} onClick={toggleMute}>{muted?'🔇':'🔊'}</button>
          <button className={`play-btn${playing?' playing':''}`} onClick={togglePlay}>{playing?'■ Stop':'▶ Play'}</button>
          <span className="ctrl-label">BPM</span>
          <input type="range" className="bpm-range" min={60} max={200} value={bpm} onChange={e=>setBpm(parseInt(e.target.value,10))}/>
          <span className="bpm-val">{bpm}</span>
        </div>
        <span className="step-display">{playing?`step ${String(activeIndex+1).padStart(2,'0')}`:'step —'}</span>
      </div>

      <div className="tunes">
        {INSTRUMENT_NAMES.map((_,i)=>(
          <div key={i} className="tune">
            <div className={`led${i===activeIndex&&playing?' on':''}`}/>
            <div className="tune-label" onClick={()=>cycleSound(i)}>{soundTypes[i].toUpperCase()}</div>
            <div className="knob"><div className="knob-line"/></div>
          </div>
        ))}
      </div>

      <div className="bar">
        {Array.from({length:STEP_COUNT},(_,i)=>{
          const isSep=i>0&&i%GROUP_SIZE===0;
          return (
            <span key={i}>
              {isSep&&<div className="sep"/>}
              <div
                className={`step ${STEP_COLORS[Math.floor(i/GROUP_SIZE)]}${i===activeIndex?' active':''}`}
                onClick={()=>toggleStep(i)}
              >
                <div className={`dot${steps[i]?' on':''}`}/>
              </div>
            </span>
          );
        })}
      </div>

      <OscilloscopeCanvas/>

      <div className="status">
        <span><span className={`status-led${playing?' active':''}`}/>Web Audio API</span>
        <span>{playing?`Playing at ${bpm} BPM`:'Click play to start'}</span>
        <span>Next.js · SSG · Client Component</span>
      </div>
    </div>
  );
}

/* Canvas oscilloscope come componente separato per isolare useRef */
function OscilloscopeCanvas() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas=canvasRef.current; if(!canvas) return;
    const ctx=canvas.getContext('2d'); let alive=true;
    const resize=()=>{canvas.width=canvas.offsetWidth;canvas.height=canvas.offsetHeight;};
    resize(); window.addEventListener('resize',resize);
    const draw=()=>{
      if(!alive) return; requestAnimationFrame(draw);
      const{width:w,height:h}=canvas; ctx.clearRect(0,0,w,h);
      const data=Audio.getWaveform();
      if(!data){ctx.strokeStyle='#0f1518';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();return;}
      ctx.strokeStyle='#70e0b0';ctx.lineWidth=1.2;ctx.beginPath();
      for(let i=0;i<Audio.bufferLength;i++){const x=(i/Audio.bufferLength)*w,y=((data[i]-128)/128)*(h/2)+h/2;i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);}
      ctx.stroke();
    };
    draw();
    return()=>{alive=false;window.removeEventListener('resize',resize);};
  },[]);
  return <div className="osc-wrap"><span className="osc-label">Oscilloscope</span><canvas className="oscilloscope" ref={canvasRef}/></div>;
}
