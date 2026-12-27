import { PASSI, type Brano } from '../dominio/tipi.ts';
import { durataPasso } from './pianificatore.ts';

/* Un punto della sequenza: quale battuta e quale passo. */
export interface Posto {
  readonly posizione: number;
  readonly passo: number;
}

/* Un passo qualunque già annunciato dal pianificatore: da lì la griglia si prolunga nei due versi. */
export interface Riferimento extends Posto {
  /* L'istante in cui suona, swing compreso. */
  readonly tempo: number;
}

/*
 * Il passo che suona più vicino a `tempo`. I passi in levare sono spostati dallo swing, quindi il confine
 * fra due passi sta a metà fra i loro istanti veri e non fra quelli della griglia dritta. Sul confine
 * esatto vince il passo che deve ancora venire.
 */
export function quantizza(tempo: number, riferimento: Riferimento, brano: Pick<Brano, 'bpm' | 'swing' | 'sequenza'>): Posto {
  // `& 1` vale 1 anche per i dispari negativi, dove `% 2` darebbe -1.
  const istante = (n: number): number => n + (n & 1) * brano.swing;
  // Misurato in passi, contando dal passo 0 della battuta a cui appartiene il riferimento.
  const x = istante(riferimento.passo) + (tempo - riferimento.tempo) / durataPasso(brano.bpm);
  const prima = Math.floor(x);
  const n = Math.abs(x - istante(prima)) < istante(prima + 1) - x ? prima : prima + 1;
  return {
    posizione: resto(riferimento.posizione + Math.floor(n / PASSI), brano.sequenza.length),
    passo: resto(n, PASSI),
  };
}

/* Il resto sempre positivo: prima del passo 0 si torna in fondo, non sotto zero. */
const resto = (n: number, modulo: number): number => ((n % modulo) + modulo) % modulo;
