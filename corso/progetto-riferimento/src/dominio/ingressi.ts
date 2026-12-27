import { VOCI, type Accento, type Voce } from './tipi.ts';

/* La fila centrale della tastiera, nell'ordine delle tracce. */
export const TASTI: Record<Voce, string> = { kick: 'A', snare: 'S', hat: 'D', clap: 'F', tom: 'G', perc: 'H' };

/* Si guarda la lettera e non la posizione del tasto: è la lettera che la pagina mostra. */
export const voceDelTasto = (tasto: string): Voce | null =>
  VOCI.find((voce) => TASTI[voce] === tasto.toUpperCase()) ?? null;

/* Le percussioni del General MIDI, ridotte a sei: è la disposizione di fabbrica di quasi tutti i pad. */
const NOTE: Record<Voce, readonly number[]> = {
  kick: [35, 36], snare: [38, 40], hat: [42, 44, 46], clap: [39], tom: [41, 43, 45, 47, 48, 50], perc: [37, 56],
};
const NOTA_ACCESA = 0x90;
const VELOCITA_ACCENTO = 100;

/* I byte arrivano da un dispositivo qualunque: ciò che non è una nota accesa e conosciuta vale null. */
export function leggiNota(dati: Uint8Array | null): { voce: Voce; intensita: Accento } | null {
  const [stato = 0, nota = 0, velocita = 0] = dati ?? [];
  // I quattro bit bassi sono il canale. Velocità 0 è il modo in cui molti dispositivi scrivono Note Off.
  if ((stato & 0xf0) !== NOTA_ACCESA || velocita === 0) return null;
  const voce = VOCI.find((v) => NOTE[v].includes(nota));
  return voce ? { voce, intensita: velocita >= VELOCITA_ACCENTO ? 2 : 1 } : null;
}
