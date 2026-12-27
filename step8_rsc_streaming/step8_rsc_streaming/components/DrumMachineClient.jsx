'use client';
/*
 * components/DrumMachineClient.jsx — Client Component
 *
 * Novità rispetto a Step 7:
 * Riceve `children` come prop — questi children sono Server Components
 * (PresetsPanel con i preset fetchati lato server).
 * React gestisce correttamente la composizione Server/Client:
 * i children vengono inseriti nella posizione corretta nell'output HTML
 * e aggiornati via streaming quando i loro dati sono pronti.
 *
 * Il componente ascolta l'evento 'load-preset' dispatchato da PresetButton
 * per aggiornare lo stato senza ricevere callbacks attraverso il confine
 * server/client (che non è possibile con funzioni).
 *
 * Il pattern è: Server Component passa dati → Client Component gestisce stato
 *               Client Component non passa callbacks → usa eventi browser
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { STEP_COUNT, GROUP_SIZE, INSTRUMENT_NAMES, SOUND_TYPES, STEP_COLORS, DEFAULT_SOUND_BY_GROUP } from '../config.js';
import Audio from '../audio.js';

const initSounds = () => INSTRUMENT_NAMES.map((_,i)=>DEFAULT_SOUND_BY_GROUP[Math.floor(i/GROUP_SIZE)]??'perc');

export default function DrumMachineClient({ defaultPattern, defaultBpm, children }) {
  const [steps,       setSteps]       = useState(()=>{const s=Array(STEP_COUNT).fill(false);(defaultPattern??[]).forEach(i=>{s[i]=true;});return s;});
  const [soundTypes,  setSoundTypes]  = useState(initSounds);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [playing,     setPlaying]     = useState(false);
  const [muted,       setMuted]       = useState(false);
  const [bpm,         setBpm]         = useState(defaultBpm??120);
  const backup=useRef(Array(STEP_COUNT).fill(false));
  const timerRef=useRef(null);
  const stateRef=useRef({steps,muted,soundTypes});
  useEffect(()=>{stateRef.current={steps,muted,soundTypes};});
  const beatMs=useCallback(()=>Math.round(60000/bpm),[bpm]);

  useEffect(()=>{
    if(!playing){clearInterval(timerRef.current);setActiveIndex(-1);return;}
    const tick=()=>setActiveIndex(prev=>{const next=(prev+1)%STEP_COUNT;const{steps:s,muted:m,soundTypes:st}=stateRef.current;if(!m&&s[next])Audio.trigger(st[next]);return next;});
    timerRef.current=setInterval(tick,beatMs());
    return()=>clearInterval(timerRef.current);
  },[playing,beatMs]);

  /* Ascolta l'evento custom da PresetButton (Server Component → Client Component) */
  useEffect(()=>{
    const handler=(e)=>{
      const pattern=e.detail;
      const s=Array(STEP_COUNT).fill(false);
      pattern.forEach(i=>{s[i]=true;});
      setSteps(s);
    };
    window.addEventListener('load-preset',handler);
    return()=>window.removeEventListener('load-preset',handler);
  },[]);

  const toggleStep=useCallback(i=>{setSteps(p=>{const n=[...p];n[i]=!n[i];return n;});Audio.trigger(soundTypes[i]);},[soundTypes]);
  const toggleMute=useCallback(()=>{setMuted(p=>{if(!p){backup.current=[...steps];setSteps(Array(STEP_COUNT).fill(false));}else{setSteps([...backup.current]);backup.current=Array(STEP_COUNT).fill(false);}return !p;});},[steps]);
  const togglePlay=useCallback(()=>setPlaying(p=>!p),[]);
  const cycleSound=useCallback(i=>{setSoundTypes(p=>{const n=[...p];n[i]=SOUND_TYPES[(SOUND_TYPES.indexOf(n[i])+1)%SOUND_TYPES.length];return n;});},[]);

  return (
    <div className="drum-machine">
      {/*
        children contiene PresetsPanel (Server Component).
        React inserisce qui il RSC Payload streamed dal server.
        DrumMachineClient non sa niente di come i preset sono stati caricati.
      */}
      {children}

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
          return (<span key={i}>{isSep&&<div className="sep"/>}<div className={`step ${STEP_COLORS[Math.floor(i/GROUP_SIZE)]}${i===activeIndex?' active':''}`} onClick={()=>toggleStep(i)}><div className={`dot${steps[i]?' on':''}`}/></div></span>);
        })}
      </div>

      <OscCanvas/>

      <div className="status">
        <span><span className={`status-led${playing?' active':''}`}/>Web Audio API</span>
        <span>{playing?`Playing at ${bpm} BPM`:'Click play to start'}</span>
        <span>RSC · Streaming · Suspense</span>
      </div>
    </div>
  );
}

function OscCanvas() {
  const canvasRef=useRef(null);
  useEffect(()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const ctx=canvas.getContext('2d');let alive=true;
    const resize=()=>{canvas.width=canvas.offsetWidth;canvas.height=canvas.offsetHeight;};
    resize();window.addEventListener('resize',resize);
    const draw=()=>{if(!alive)return;requestAnimationFrame(draw);const{width:w,height:h}=canvas;ctx.clearRect(0,0,w,h);const data=Audio.getWaveform();if(!data){ctx.strokeStyle='#0a1812';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();return;}ctx.strokeStyle='#70e0b0';ctx.lineWidth=1.2;ctx.beginPath();for(let i=0;i<Audio.bufferLength;i++){const x=(i/Audio.bufferLength)*w,y=((data[i]-128)/128)*(h/2)+h/2;i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);}ctx.stroke();};
    draw();
    return()=>{alive=false;window.removeEventListener('resize',resize);};
  },[]);
  return <div className="osc-wrap"><span className="osc-label">Oscilloscope</span><canvas className="oscilloscope" ref={canvasRef}/></div>;
}
