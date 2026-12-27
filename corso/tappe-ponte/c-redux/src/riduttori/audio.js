import { AUDIO_ATTIVATO } from '../azioni/tipi.js';

// Nello stato sta solo il fatto. L'AudioContext non è un dato: vive in src/audio.js.
export default function audio(stato = { attivo: false }, azione) {
  return azione.type === AUDIO_ATTIVATO ? { attivo: true } : stato;
}
