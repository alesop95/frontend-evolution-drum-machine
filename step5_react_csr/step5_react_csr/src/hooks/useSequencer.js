/*
 * src/hooks/useSequencer.js
 *
 * CUSTOM HOOK — la novità architetturale fondamentale di React Hooks (2019).
 *
 * Negli step 0-4 la logica del sequencer era nel Controller (ui.js):
 * variabili locali a scope di modulo, setInterval gestito manualmente,
 * cleanup impossibile senza ricaricare la pagina.
 *
 * Con un custom hook quella stessa logica diventa:
 * - Riutilizzabile: qualsiasi componente può chiamare useSequencer()
 * - Testabile: il hook è una funzione pura di React, mockabile
 * - Lifecycle-aware: useEffect gestisce mount/unmount e cleanup automatico
 *   del setInterval — nessun memory leak
 *
 * useState introduce lo stato LOCALE al componente.
 * Questo risolve il problema del singleton globale di Step 4:
 * ogni istanza del componente ha il proprio stato isolato.
 * Due drum machine sulla stessa pagina non condividono stato.
 *
 * useRef è usato per l'intervallo del clock: i ref sopravvivono
 * ai re-render senza causarli (a differenza di useState).
 *
 * VIRTUAL DOM — perché _render() O(n) non esiste più:
 * Quando chiamo setSteps([...]) React confronta il Virtual DOM
 * precedente con quello nuovo e aggiorna SOLO i nodi DOM che
 * sono effettivamente cambiati. Se un solo step cambia stato,
 * React aggiorna un solo <div>. Il developer non deve più
 * iterare tutti gli step: descrive lo stato desiderato
 * e React calcola il diff minimo.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import Audio from '../audio.js';
import {
  STEP_COUNT, DEFAULT_BPM, INSTRUMENT_NAMES,
  GROUP_SIZE, SOUND_TYPES, DEFAULT_SOUND_BY_GROUP
} from '../config.js';

const initSteps   = () => Array(STEP_COUNT).fill(false);
const initSounds  = () => INSTRUMENT_NAMES.map((_, i) =>
  DEFAULT_SOUND_BY_GROUP[Math.floor(i / GROUP_SIZE)] ?? 'perc'
);

/* Pattern demo iniziale */
const DEMO = [0, 4, 8, 12, 2, 6, 10, 14];

export function useSequencer() {
  /* ── Model: stato locale React ────────────────────────────────────────── */
  const [steps,       setSteps]       = useState(() => {
    const s = initSteps();
    DEMO.forEach(i => { s[i] = true; });
    return s;
  });
  const [soundTypes,  setSoundTypes]  = useState(initSounds);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [playing,     setPlaying]     = useState(false);
  const [muted,       setMuted]       = useState(false);
  const [bpm,         setBpm]         = useState(DEFAULT_BPM);

  /* Ref per il backup mute — non causa re-render se cambia */
  const stepsBackup = useRef(initSteps());

  /* Ref per il timer del clock — non causa re-render */
  const timerRef = useRef(null);

  /* Ref per lo snapshot corrente di steps/muted/soundTypes
   * usato dentro il clock (evita closure stale) */
  const stateRef = useRef({ steps, muted, soundTypes, activeIndex });
  useEffect(() => {
    stateRef.current = { steps, muted, soundTypes, activeIndex };
  });

  /* ── Clock ────────────────────────────────────────────────────────────── */
  const beatMs = useCallback(() => Math.round(60000 / bpm), [bpm]);

  useEffect(() => {
    if (!playing) {
      clearInterval(timerRef.current);
      timerRef.current = null;
      setActiveIndex(-1);
      return;
    }

    const tick = () => {
      setActiveIndex(prev => {
        const next = (prev + 1) % STEP_COUNT;
        const { steps: s, muted: m, soundTypes: st } = stateRef.current;
        if (!m && s[next]) {
          Audio.trigger(st[next]);
        }
        return next;
      });
    };

    timerRef.current = setInterval(tick, beatMs());

    /*
     * useEffect cleanup — eseguito quando playing cambia o il componente
     * viene smontato. Garantisce che il setInterval non sopravviva.
     * Negli step precedenti questo cleanup non esisteva: il timer
     * continuava a girare anche dopo che l'UI era "distrutta".
     */
    return () => clearInterval(timerRef.current);
  }, [playing, beatMs]);

  /* ── Azioni (Controller) ──────────────────────────────────────────────── */

  const toggleStep = useCallback((i) => {
    setSteps(prev => {
      const next = [...prev];
      next[i] = !next[i];
      return next;
    });
    Audio.trigger(soundTypes[i]);   /* preview al click */
  }, [soundTypes]);

  const toggleMute = useCallback(() => {
    setMuted(prev => {
      if (!prev) {
        stepsBackup.current = [...steps];
        setSteps(Array(STEP_COUNT).fill(false));
      } else {
        setSteps([...stepsBackup.current]);
        stepsBackup.current = initSteps();
      }
      return !prev;
    });
  }, [steps]);

  const togglePlay = useCallback(() => {
    setPlaying(prev => !prev);
  }, []);

  const cycleSoundType = useCallback((i) => {
    setSoundTypes(prev => {
      const next = [...prev];
      const idx  = (SOUND_TYPES.indexOf(next[i]) + 1) % SOUND_TYPES.length;
      next[i] = SOUND_TYPES[idx];
      return next;
    });
  }, []);

  const handleBpmChange = useCallback((v) => {
    setBpm(parseInt(v, 10));
  }, []);

  return {
    /* stato */
    steps, soundTypes, activeIndex, playing, muted, bpm,
    /* azioni */
    toggleStep, toggleMute, togglePlay, cycleSoundType, handleBpmChange
  };
}
