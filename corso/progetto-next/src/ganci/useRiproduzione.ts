import { useSyncExternalStore } from 'react';
import type { MotoreAudio } from '../audio/motore.ts';

/*
 * Due ganci e non uno: chi legge solo `inRiproduzione` non si ridisegna a ogni passo. React confronta
 * il valore restituito con Object.is, quindi conviene estrarre un primitivo e non l'oggetto intero.
 * Il terzo argomento è l'istantanea dell'HTML costruito dal server, che React rilegge durante l'hydration:
 * là il motore è sempre fermo.
 */
export const useInRiproduzione = (motore: MotoreAudio): boolean =>
  useSyncExternalStore(motore.iscrivi, () => motore.istantanea().inRiproduzione, () => false);

export const usePassoCorrente = (motore: MotoreAudio): number =>
  useSyncExternalStore(motore.iscrivi, () => motore.istantanea().passo, () => -1);
