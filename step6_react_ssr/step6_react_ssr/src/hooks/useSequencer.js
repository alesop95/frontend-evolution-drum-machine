/*
 * src/hooks/useSequencer.js
 * Identico a Step 5. Il hook gira solo sul client (importato da entry-client).
 * Sul server, App viene renderizzato con stato iniziale statico senza questo hook.
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import Audio from '../audio.js';
import { STEP_COUNT, DEFAULT_BPM, INSTRUMENT_NAMES, GROUP_SIZE, SOUND_TYPES, DEFAULT_SOUND_BY_GROUP } from '../config.js';

const initSteps  = () => Array(STEP_COUNT).fill(false);
const initSounds = () => INSTRUMENT_NAMES.map((_,i) => DEFAULT_SOUND_BY_GROUP[Math.floor(i/GROUP_SIZE)]??'perc');
const DEMO = [0,4,8,12,2,6,10,14];

export function useSequencer() {
  const [steps,      setSteps]      = useState(() => { const s=initSteps(); DEMO.forEach(i=>{s[i]=true;}); return s; });
  const [soundTypes, setSoundTypes] = useState(initSounds);
  const [activeIndex,setActiveIndex]= useState(-1);
  const [playing,    setPlaying]    = useState(false);
  const [muted,      setMuted]      = useState(false);
  const [bpm,        setBpm]        = useState(DEFAULT_BPM);
  const stepsBackup = useRef(initSteps());
  const timerRef    = useRef(null);
  const stateRef    = useRef({ steps, muted, soundTypes });
  useEffect(() => { stateRef.current = { steps, muted, soundTypes }; });
  const beatMs = useCallback(() => Math.round(60000/bpm), [bpm]);
  useEffect(() => {
    if (!playing) { clearInterval(timerRef.current); timerRef.current=null; setActiveIndex(-1); return; }
    const tick = () => setActiveIndex(prev => {
      const next=(prev+1)%STEP_COUNT;
      const {steps:s,muted:m,soundTypes:st}=stateRef.current;
      if(!m && s[next]) Audio.trigger(st[next]);
      return next;
    });
    timerRef.current = setInterval(tick, beatMs());
    return () => clearInterval(timerRef.current);
  }, [playing, beatMs]);
  const toggleStep      = useCallback((i) => { setSteps(p=>{const n=[...p]; n[i]=!n[i]; return n;}); Audio.trigger(soundTypes[i]); }, [soundTypes]);
  const toggleMute      = useCallback(() => { setMuted(p=>{ if(!p){stepsBackup.current=[...steps];setSteps(Array(STEP_COUNT).fill(false));}else{setSteps([...stepsBackup.current]);stepsBackup.current=initSteps();} return !p;}); }, [steps]);
  const togglePlay      = useCallback(() => setPlaying(p=>!p), []);
  const cycleSoundType  = useCallback((i) => { setSoundTypes(p=>{const n=[...p];n[i]=SOUND_TYPES[(SOUND_TYPES.indexOf(n[i])+1)%SOUND_TYPES.length];return n;}); }, []);
  const handleBpmChange = useCallback((v) => setBpm(parseInt(v,10)), []);
  return { steps, soundTypes, activeIndex, playing, muted, bpm, toggleStep, toggleMute, togglePlay, cycleSoundType, handleBpmChange };
}
