import type { Intensita, Voce } from '../dominio/tipi.ts';

/* Record costringe a dare un nome a ogni voce: aggiungerne una in VOCI fa fallire la build qui. */
export const NOMI: Record<Voce, string> = {
  kick: 'Kick', snare: 'Snare', hat: 'Hi-hat', clap: 'Clap', tom: 'Tom', perc: 'Perc',
};

export const NOMI_INTENSITA: Record<Intensita, string> = {
  0: 'spento', 1: 'acceso', 2: 'accentato',
};
