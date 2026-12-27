'use client';

import { MotoreAudio } from '../audio/motore.ts';
import { BRANO_INIZIALE } from '../dominio/brano.ts';
import type { Brano } from '../dominio/tipi.ts';
import { App } from './App.tsx';

/*
 * Il confine: una pagina server non può passare un motore, che è un'istanza di classe. Nasce qui, fuori
 * dall'albero, e resta uno solo mentre si naviga: un motore per pagina lascerebbe aperto a ogni cambio di
 * ritmo il proprio AudioContext. Durante la build il modulo viene eseguito, ma il motore resta fermo.
 */
const motore = new MotoreAudio(BRANO_INIZIALE);

export function Macchina({ ritmo, brano }: { ritmo: string; brano: Brano }) {
  return <App motore={motore} ritmo={ritmo} branoIniziale={brano} />;
}
