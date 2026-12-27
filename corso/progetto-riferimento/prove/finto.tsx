import { render, screen } from '@testing-library/react';
import { StrictMode, type ComponentProps } from 'react';
import { vi } from 'vitest';
import type { Istantanea, MotoreAudio } from '../src/audio/motore.ts';
import { BRANO_INIZIALE } from '../src/dominio/brano.ts';
import type { Brano } from '../src/dominio/tipi.ts';
import { App } from '../src/ui/App.tsx';

/* Per le prove degli incrementi. Quelle della tappa 9 restano come sono, col loro motore finto. */
let stato: Istantanea;
const ascoltatori = new Set<() => void>();

const motoreFinto = () => ({
  iscrivi: (a: () => void) => { ascoltatori.add(a); return () => ascoltatori.delete(a); },
  istantanea: () => stato, analizzatore: null, aggiorna: vi.fn((_: Brano) => {}),
  prova: vi.fn(async (..._: Parameters<MotoreAudio['prova']>) => {}), avvia: vi.fn(async () => {}), ferma: vi.fn(),
  passoVicino: vi.fn((_: number): ReturnType<MotoreAudio['passoVicino']> => null),
});

export function monta(altre: Partial<ComponentProps<typeof App>> = {}) {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  stato = { inRiproduzione: false, posizione: -1, passo: -1 };
  const motore = motoreFinto();
  const vista = render(
    <StrictMode><App motore={motore as unknown as MotoreAudio} branoIniziale={BRANO_INIZIALE} {...altre} /></StrictMode>,
  );
  const vai = (nuovo: Istantanea) => { stato = nuovo; ascoltatori.forEach((a) => a()); };
  return { ...vista, motore, vai };
}

export const premi = (nome: string) => screen.getByRole<HTMLButtonElement>('button', { name: nome });
export const cursore = (nome: string) => screen.getByLabelText<HTMLInputElement>(nome);
