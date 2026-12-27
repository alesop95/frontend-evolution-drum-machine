/* Regole della macchina: valori e funzioni pure, senza segnali e senza browser. */

export const STRUMENTI = [
  'KICK', 'SNARE', 'HAT', 'TOM1',
  'TOM2', 'CLAVE', 'COWBL', 'SHKR',
  'CLAP', 'RIM', 'CYMB', 'PERC',
  'BASS1', 'BASS2', 'LEAD', 'PAD',
];
export const PASSI = STRUMENTI.length;
export const PASSI_PER_GRUPPO = 4;
export const COLORI = ['red', 'orange', 'yellow', 'white'];

export const battutaVuota = () => Array(PASSI).fill(false);
export const motivoIniziale = () => battutaVuota().map((_, i) => i % 2 === 0);

export const passoSuccessivo = (corrente) => (corrente + 1) % PASSI;
export const intervalloMs = (bpm) => Math.round(60000 / bpm);

export const contatore = (inRiproduzione, corrente) =>
  inRiproduzione ? `STEP ${String(corrente + 1).padStart(2, '0')}` : 'STEP —';

export function messaggio({ inRiproduzione, bpm, fermata, audioPronto }) {
  if (inRiproduzione) return `Playing at ${bpm} BPM`;
  if (fermata) return 'Stopped';
  return audioPronto ? 'Web Audio API active' : 'Click PLAY to start';
}
