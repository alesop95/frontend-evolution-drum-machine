import { AVANZA, AVVIA, FERMA, IMPOSTA_BPM } from '../azioni/tipi.js';
import { BPM_MAX, BPM_MIN, PASSI } from '../config.js';

export const statoIniziale = { suona: false, giaFermato: false, passoAttivo: 0, bpm: 120 };

export default function trasporto(stato = statoIniziale, azione) {
  switch (azione.type) {
    case AVVIA:
      return { ...stato, suona: true, passoAttivo: -1 };
    case FERMA:
      return { ...stato, suona: false, giaFermato: true, passoAttivo: -1 };
    case AVANZA:
      return { ...stato, passoAttivo: (stato.passoAttivo + 1) % PASSI };
    case IMPOSTA_BPM: {
      const bpm = Math.min(BPM_MAX, Math.max(BPM_MIN, azione.bpm));
      return bpm === stato.bpm ? stato : { ...stato, bpm };
    }
    default:
      return stato;
  }
}
