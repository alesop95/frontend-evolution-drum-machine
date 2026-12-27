import { useSyncExternalStore } from 'react';
import type { MotoreAudio } from '../audio/motore.ts';
import type { NomePattern, Sequenza } from '../dominio/tipi.ts';

/*
 * Più ganci e non uno: chi legge solo `inRiproduzione` non si ridisegna a ogni passo. React confronta
 * il valore restituito con Object.is, quindi conviene estrarre un primitivo e non l'oggetto intero.
 */
export const useInRiproduzione = (motore: MotoreAudio): boolean =>
  useSyncExternalStore(motore.iscrivi, () => motore.istantanea().inRiproduzione);

/* Il passo che si sente, se appartiene al pattern mostrato; -1 altrimenti, e la testina non compare. */
export const usePassoCorrente = (motore: MotoreAudio, sequenza: Sequenza, pattern: NomePattern): number =>
  useSyncExternalStore(motore.iscrivi, () => {
    const { posizione, passo } = motore.istantanea();
    return sequenza[posizione] === pattern ? passo : -1;
  });

export const usePosizioneCorrente = (motore: MotoreAudio): number =>
  useSyncExternalStore(motore.iscrivi, () => motore.istantanea().posizione);
