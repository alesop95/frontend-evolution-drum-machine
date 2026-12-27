import { useEffect, useEffectEvent } from 'react';
import { voceDelTasto } from '../dominio/ingressi.ts';
import type { Voce } from '../dominio/tipi.ts';

/* Dove una lettera serve a scrivere o a scegliere. I cursori sono <input>, ma le lettere non le usano. */
const SCRITTURA = 'input:not([type="range"]), textarea, select, [contenteditable]:not([contenteditable="false"])';

export function useTastiera(attiva: boolean, suVoce: (voce: Voce, istante: number) => void): void {
  // Legge sempre lo stato più recente senza togliere e rimettere l'ascoltatore a ogni modifica del brano.
  const suona = useEffectEvent(suVoce);

  useEffect(() => {
    if (!attiva) return;
    const ascolta = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target instanceof Element && e.target.closest(SCRITTURA)) return;
      const voce = voceDelTasto(e.key);
      if (voce) suona(voce, e.timeStamp);
    };
    window.addEventListener('keydown', ascolta);
    return () => window.removeEventListener('keydown', ascolta);
  }, [attiva]);
}
