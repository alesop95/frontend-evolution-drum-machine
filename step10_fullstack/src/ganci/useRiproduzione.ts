import { useSyncExternalStore } from 'react';
import type { MotoreAudio } from '../audio/motore.ts';

/*
 * Due ganci e non uno: chi legge solo `inRiproduzione` non si ridisegna a ogni passo. React confronta
 * il valore restituito con Object.is, quindi conviene estrarre un primitivo e non l'oggetto intero.
 */
export const useInRiproduzione = (motore: MotoreAudio): boolean =>
  useSyncExternalStore(motore.iscrivi, () => motore.istantanea().inRiproduzione);

export const usePassoCorrente = (motore: MotoreAudio): number =>
  useSyncExternalStore(motore.iscrivi, () => motore.istantanea().passo);
