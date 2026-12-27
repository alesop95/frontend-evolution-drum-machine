import { limita } from './brano.ts';
import {
  BPM_MAX, BPM_MIN, PASSI, SWING_MAX,
  type Azione, type Brano, type Intensita, type Traccia, type Voce,
} from './tipi.ts';

const SUCCESSIVA: Record<Intensita, Intensita> = { 0: 1, 1: 2, 2: 0 };

/*
 * Funzione pura: stesso brano e stessa azione danno sempre lo stesso risultato, e il brano ricevuto
 * non cambia mai. Le tracce non toccate conservano la loro identità: è ciò che permette a memo()
 * di saltarle confrontando un riferimento.
 */
export function riduci(brano: Brano, azione: Azione): Brano {
  switch (azione.tipo) {
    case 'passo/cicla':
      if (azione.passo < 0 || azione.passo >= PASSI) return brano;
      return suTraccia(brano, azione.voce, (t) => ({
        ...t,
        passi: t.passi.map((v, i) => (i === azione.passo ? SUCCESSIVA[v] : v)),
      }));
    case 'traccia/muta':
      return suTraccia(brano, azione.voce, (t) => ({ ...t, muta: !t.muta }));
    case 'traccia/volume':
      return suTraccia(brano, azione.voce, (t) => ({ ...t, volume: limita(azione.volume, 0, 1) }));
    case 'brano/bpm':
      return { ...brano, bpm: limita(Math.round(azione.bpm), BPM_MIN, BPM_MAX) };
    case 'brano/swing':
      return { ...brano, swing: limita(azione.swing, 0, SWING_MAX) };
    case 'brano/carica':
      // Uguale nel contenuto, per esempio lo stesso modello dopo un ricaricamento: niente da annullare.
      return JSON.stringify(azione.brano) === JSON.stringify(brano) ? brano : azione.brano;
    case 'brano/svuota':
      // Già vuoto: lo stesso riferimento dice alla storia che non c'è nulla da annullare.
      if (brano.tracce.every(vuota)) return brano;
      return { ...brano, tracce: brano.tracce.map(svuota) };
    default:
      return maiRaggiunto(azione);
  }
}

const vuota = (t: Traccia): boolean => t.passi.every((v) => v === 0);
const svuota = (t: Traccia): Traccia => (vuota(t) ? t : { ...t, passi: t.passi.map(() => 0 as const) });

function suTraccia(brano: Brano, voce: Voce, cambia: (t: Traccia) => Traccia): Brano {
  return { ...brano, tracce: brano.tracce.map((t) => (t.voce === voce ? cambia(t) : t)) };
}

/* Se un'azione nuova non viene gestita sopra, qui il tipo non è più `never` e la build si ferma. */
function maiRaggiunto(azione: never): never {
  throw new Error(`Azione non gestita: ${JSON.stringify(azione)}`);
}
