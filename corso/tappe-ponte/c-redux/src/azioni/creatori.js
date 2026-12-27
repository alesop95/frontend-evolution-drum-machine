import {
  AUDIO_ATTIVATO, AVANZA, AVVIA, COMMUTA_MUTO, COMMUTA_PASSO, FERMA, IMPOSTA_BPM,
} from './tipi.js';

export const commutaPasso = (indice) => ({ type: COMMUTA_PASSO, indice });
export const commutaMuto = () => ({ type: COMMUTA_MUTO });
export const avvia = () => ({ type: AVVIA });
export const ferma = () => ({ type: FERMA });
export const avanza = () => ({ type: AVANZA });
export const impostaBpm = (bpm) => ({ type: IMPOSTA_BPM, bpm });
export const audioAttivato = () => ({ type: AUDIO_ATTIVATO });
