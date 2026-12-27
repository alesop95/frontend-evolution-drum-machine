import { describe, expect, it } from 'vitest';
import { durataPasso, pianifica, type Cursore, type PassoPianificato } from '../src/audio/pianificatore.ts';
import { BRANO_INIZIALE } from '../src/dominio/brano.ts';
import { riduci } from '../src/dominio/riduttore.ts';
import type { Brano } from '../src/dominio/tipi.ts';

/* Simula il timer: si sveglia agli istanti dati e ogni volta guarda avanti di `anticipo`. */
function simula(brano: Brano, risvegli: number[], anticipo = 0.12): PassoPianificato[] {
  let cursore: Cursore = { posizione: 0, passo: 0, tempo: 0 };
  return risvegli.flatMap((adesso) => {
    const esito = pianifica(brano, cursore, adesso, adesso + anticipo);
    cursore = esito.cursore;
    return esito.passi;
  });
}
const regolari = (fino: number, ogni = 0.025) =>
  Array.from({ length: Math.round(fino / ogni) }, (_, i) => i * ogni);

describe('pianifica', () => {
  it('a 120 bpm un sedicesimo dura 125 ms', () => expect(durataPasso(120)).toBe(0.125));

  it('non duplica e non perde passi fra finestre consecutive', () => {
    const passi = simula(BRANO_INIZIALE, regolari(4));
    expect(passi.map((p) => p.passo)).toEqual(passi.map((_, i) => i % 16));
    passi.forEach((p, i) => expect(p.tempo).toBeCloseTo(i * 0.125, 9));
  });

  it('un timer irregolare, entro il margine, dà gli stessi istanti di uno perfetto', () => {
    const tremolante = [0, 0.09, 0.1, 0.19, 0.28, 0.3, 0.39, 0.48, 0.57, 0.66, 0.75, 0.84, 0.93];
    const attesi = simula(BRANO_INIZIALE, regolari(0.93));
    expect(simula(BRANO_INIZIALE, tremolante).slice(0, 7)).toEqual(attesi.slice(0, 7));
  });

  it('dopo una sospensione salta i passi persi e resta in griglia', () => {
    const passi = simula(BRANO_INIZIALE, [0, 1.01]);
    expect(passi.map((p) => p.passo)).toEqual([0, 9]);
    expect(passi[1]!.tempo).toBeCloseTo(1.125, 9);
  });

  it('lo swing ritarda i soli passi in levare', () => {
    const brano = riduci(BRANO_INIZIALE, { tipo: 'brano/swing', swing: 0.5 });
    const tempi = simula(brano, regolari(0.5)).slice(0, 4).map((p) => p.tempo);
    [0, 0.1875, 0.25, 0.4375].forEach((t, i) => expect(tempi[i]).toBeCloseTo(t, 9));
  });

  it('una traccia muta non produce colpi, l\'accento pesa più del normale', () => {
    const muto = riduci(BRANO_INIZIALE, { tipo: 'traccia/muta', voce: 'kick' });
    expect(simula(muto, [0])[0]!.colpi).toEqual([]);
    const kick = simula(BRANO_INIZIALE, [0])[0]!.colpi[0]!;
    expect(kick).toEqual({ voce: 'kick', tempo: 0, guadagno: 0.9 });
  });
});
