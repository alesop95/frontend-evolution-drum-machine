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
/* L'intensità di un colpo suonato: spento non è un colpo. */
export type Accento = Exclude<Intensita, 0>;

export interface Traccia {
  readonly voce: Voce;
  readonly passi: readonly Intensita[];
  readonly volume: number;
  readonly muta: boolean;
}

/* Quattro pattern che esistono sempre, anche vuoti: una sequenza non può nominarne uno che manca. */
export const NOMI_PATTERN = ['A', 'B', 'C', 'D'] as const;
export type NomePattern = (typeof NOMI_PATTERN)[number];
/* Volume e silenziamento sono della traccia dentro il pattern: lo stesso piatto può tacere in A e suonare in B. */
export type Pattern = readonly Traccia[];

/* In che ordine si suonano. Il primo elemento sta nel tipo: una sequenza vuota non si può scrivere. */
export type Sequenza = readonly [NomePattern, ...NomePattern[]];
export const SEQUENZA_MAX = 16;

export interface Brano {
  readonly bpm: number;
  /* Frazione di sedicesimo di cui ritardano i passi in levare: 0 dritto, 1/3 terzinato. */
  readonly swing: number;
  readonly pattern: Readonly<Record<NomePattern, Pattern>>;
  readonly sequenza: Sequenza;
}

/*
 * Unione discriminata: il campo `tipo` dice al compilatore quali altri campi esistono. Le azioni su passi e
 * tracce riguardano il pattern mostrato, che la storia conosce; un colpo registrato dice da sé il proprio.
 */
export type Azione =
  | { readonly tipo: 'passo/cicla'; readonly voce: Voce; readonly passo: number }
  | {
    readonly tipo: 'passo/registra'; readonly pattern: NomePattern;
    readonly voce: Voce; readonly passo: number; readonly intensita: Accento;
  }
  | { readonly tipo: 'traccia/muta'; readonly voce: Voce }
  | { readonly tipo: 'traccia/volume'; readonly voce: Voce; readonly volume: number }
  | { readonly tipo: 'sequenza/aggiungi'; readonly pattern: NomePattern }
  | { readonly tipo: 'sequenza/togli'; readonly posizione: number }
  | { readonly tipo: 'brano/bpm'; readonly bpm: number }
  | { readonly tipo: 'brano/swing'; readonly swing: number }
  | { readonly tipo: 'brano/carica'; readonly brano: Brano }
  | { readonly tipo: 'brano/svuota' };
