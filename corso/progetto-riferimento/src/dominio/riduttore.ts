import { limita } from './brano.ts';
import {
  BPM_MAX, BPM_MIN, PASSI, SEQUENZA_MAX, SWING_MAX,
  type Azione, type Brano, type Intensita, type NomePattern, type Traccia, type Voce,
} from './tipi.ts';

const SUCCESSIVA: Record<Intensita, Intensita> = { 0: 1, 1: 2, 2: 0 };

/*
 * Funzione pura: stesso brano e stessa azione danno sempre lo stesso risultato, e il brano ricevuto
 * non cambia mai. Le tracce non toccate conservano la loro identità: è ciò che permette a memo()
 * di saltarle confrontando un riferimento. `nome` è il pattern a cui si riferiscono passi e tracce.
 */
export function riduci(brano: Brano, azione: Azione, nome: NomePattern = 'A'): Brano {
  switch (azione.tipo) {
    case 'passo/cicla':
      if (azione.passo < 0 || azione.passo >= PASSI) return brano;
      return suTraccia(brano, nome, azione.voce, (t) => ({
        ...t,
        passi: t.passi.map((v, i) => (i === azione.passo ? SUCCESSIVA[v] : v)),
      }));
    case 'passo/registra': {
      // Si suona sopra ciò che c'è: un colpo leggero non abbassa un accento, e se non cambia nulla non si annulla nulla.
      const attuale = brano.pattern[azione.pattern].find((t) => t.voce === azione.voce)?.passi[azione.passo];
      if (attuale === undefined || attuale >= azione.intensita) return brano;
      return suTraccia(brano, azione.pattern, azione.voce, (t) => ({
        ...t,
        passi: t.passi.map((v, i) => (i === azione.passo ? azione.intensita : v)),
      }));
    }
    case 'traccia/muta':
      return suTraccia(brano, nome, azione.voce, (t) => ({ ...t, muta: !t.muta }));
    case 'traccia/volume':
      return suTraccia(brano, nome, azione.voce, (t) => ({ ...t, volume: limita(azione.volume, 0, 1) }));
    case 'sequenza/aggiungi':
      if (brano.sequenza.length >= SEQUENZA_MAX) return brano;
      return { ...brano, sequenza: [...brano.sequenza, azione.pattern] };
    case 'sequenza/togli': {
      const [prima, ...altre] = brano.sequenza.filter((_, i) => i !== azione.posizione);
      // L'unica rimasta non si toglie, e una posizione inesistente non cambia nulla.
      if (prima === undefined || altre.length + 1 === brano.sequenza.length) return brano;
      return { ...brano, sequenza: [prima, ...altre] };
    }
    case 'brano/bpm':
      return { ...brano, bpm: limita(Math.round(azione.bpm), BPM_MIN, BPM_MAX) };
    case 'brano/swing':
      return { ...brano, swing: limita(azione.swing, 0, SWING_MAX) };
    case 'brano/carica':
      // Uguale nel contenuto, per esempio lo stesso modello dopo un ricaricamento: niente da annullare.
      return JSON.stringify(azione.brano) === JSON.stringify(brano) ? brano : azione.brano;
    case 'brano/svuota':
      // Già vuoto: lo stesso riferimento dice alla storia che non c'è nulla da annullare.
      if (brano.pattern[nome].every(vuota)) return brano;
      return conPattern(brano, nome, svuota);
    default:
      return maiRaggiunto(azione);
  }
}

const vuota = (t: Traccia): boolean => t.passi.every((v) => v === 0);
const svuota = (t: Traccia): Traccia => (vuota(t) ? t : { ...t, passi: t.passi.map(() => 0 as const) });

const conPattern = (brano: Brano, nome: NomePattern, cambia: (t: Traccia) => Traccia): Brano =>
  ({ ...brano, pattern: { ...brano.pattern, [nome]: brano.pattern[nome].map(cambia) } });

const suTraccia = (brano: Brano, nome: NomePattern, voce: Voce, cambia: (t: Traccia) => Traccia): Brano =>
  conPattern(brano, nome, (t) => (t.voce === voce ? cambia(t) : t));

/* Se un'azione nuova non viene gestita sopra, qui il tipo non è più `never` e la build si ferma. */
function maiRaggiunto(azione: never): never {
  throw new Error(`Azione non gestita: ${JSON.stringify(azione)}`);
}
