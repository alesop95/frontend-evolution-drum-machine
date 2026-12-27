/*
 * Il dominio come dati: nessuna classe, nessun metodo, nessun riferimento al DOM o all'audio.
 * Tutto ciò che sta qui si può serializzare in JSON e confrontare in una prova.
 */

export const PASSI = 16;
export const PASSI_PER_BATTITO = 4;
export const BPM_MIN = 60;
export const BPM_MAX = 200;
export const SWING_MAX = 0.5;

/* L'elenco è un valore e il tipo si ricava da lì: aggiunta una voce, la build indica dove completarla. */
export const VOCI = ['kick', 'snare', 'hat', 'clap', 'tom', 'perc'] as const;
export type Voce = (typeof VOCI)[number];

/* 0 spento, 1 normale, 2 accentato. Un'unione di letterali rende impossibile scrivere 3. */
export type Intensita = 0 | 1 | 2;

export interface Traccia {
  readonly voce: Voce;
  readonly passi: readonly Intensita[];
  readonly volume: number;
  readonly muta: boolean;
}

export interface Brano {
  readonly bpm: number;
  /* Frazione di sedicesimo di cui ritardano i passi in levare: 0 dritto, 1/3 terzinato. */
  readonly swing: number;
  readonly tracce: readonly Traccia[];
}

/* Unione discriminata: il campo `tipo` dice al compilatore quali altri campi esistono. */
export type Azione =
  | { readonly tipo: 'passo/cicla'; readonly voce: Voce; readonly passo: number }
  | { readonly tipo: 'traccia/muta'; readonly voce: Voce }
  | { readonly tipo: 'traccia/volume'; readonly voce: Voce; readonly volume: number }
  | { readonly tipo: 'brano/bpm'; readonly bpm: number }
  | { readonly tipo: 'brano/swing'; readonly swing: number }
  | { readonly tipo: 'brano/carica'; readonly brano: Brano }
  | { readonly tipo: 'brano/svuota' };
