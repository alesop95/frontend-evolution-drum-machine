import { describe, expect, it } from 'vitest';
import { BRANO_INIZIALE, daNotazione, leggiBrano, MODELLI } from '../src/dominio/brano.ts';
import { riduci } from '../src/dominio/riduttore.ts';
import { nuovaStoria, PROFONDITA, riduciStoria, type AzioneStoria } from '../src/dominio/storia.ts';
import type { Brano } from '../src/dominio/tipi.ts';

/* Congela in profondità: se il riduttore scrivesse sul brano ricevuto, la prova andrebbe in errore. */
function congela<T>(valore: T): T {
  if (typeof valore === 'object' && valore !== null) {
    Object.values(valore).forEach(congela);
    Object.freeze(valore);
  }
  return valore;
}
const brano = congela(structuredClone(BRANO_INIZIALE)) as Brano;

describe('riduci', () => {
  it('cicla un passo fra spento, acceso e accentato', () => {
    let b = riduci(brano, { tipo: 'brano/svuota' });
    const visti = [0, 1, 2, 3].map(() => {
      const v = b.pattern.A[1]!.passi[5];
      b = riduci(b, { tipo: 'passo/cicla', voce: 'snare', passo: 5 });
      return v;
    });
    expect(visti).toEqual([0, 1, 2, 0]);
  });

  it('svuotare conserva l\'identità delle tracce già vuote', () => {
    const una = riduci(riduci(brano, { tipo: 'brano/svuota' }), { tipo: 'passo/cicla', voce: 'kick', passo: 3 });
    const dopo = riduci(una, { tipo: 'brano/svuota' });
    expect(dopo.pattern.A[0]).not.toBe(una.pattern.A[0]);
    expect(dopo.pattern.A[1]).toBe(una.pattern.A[1]);
  });

  it('conserva l\'identità delle tracce non toccate', () => {
    const dopo = riduci(brano, { tipo: 'passo/cicla', voce: 'kick', passo: 3 });
    expect(dopo.pattern.A[0]).not.toBe(brano.pattern.A[0]);
    dopo.pattern.A.slice(1).forEach((t, i) => expect(t).toBe(brano.pattern.A[i + 1]));
  });

  it('limita bpm e swing e ignora un passo fuori intervallo', () => {
    expect(riduci(brano, { tipo: 'brano/bpm', bpm: 999 }).bpm).toBe(200);
    expect(riduci(brano, { tipo: 'brano/bpm', bpm: 1 }).bpm).toBe(60);
    expect(riduci(brano, { tipo: 'brano/swing', swing: 3 }).swing).toBe(0.5);
    expect(riduci(brano, { tipo: 'passo/cicla', voce: 'kick', passo: 16 })).toBe(brano);
  });
});

describe('storia', () => {
  const applica = (azioni: AzioneStoria[]) => azioni.reduce(riduciStoria, nuovaStoria(brano));

  it('annulla e ripete', () => {
    const muta: AzioneStoria = { tipo: 'traccia/muta', voce: 'hat' };
    expect(applica([muta, { tipo: 'annulla' }]).presente).toBe(brano);
    expect(applica([muta, { tipo: 'annulla' }, { tipo: 'ripeti' }]).presente.pattern.A[2]!.muta).toBe(true);
  });

  it('una modifica dopo annulla cancella il futuro', () => {
    const s = applica([{ tipo: 'brano/svuota' }, { tipo: 'annulla' }, { tipo: 'traccia/muta', voce: 'kick' }]);
    expect(s.futuro).toHaveLength(0);
  });

  it('il trascinamento di un cursore vale una sola voce', () => {
    const s = applica([121, 122, 123].map((bpm) => ({ tipo: 'brano/bpm', bpm })));
    expect(s.passato).toHaveLength(1);
    expect(riduciStoria(s, { tipo: 'annulla' }).presente.bpm).toBe(120);
  });

  it('Annulla chiude il gesto: riprendere il cursore apre una voce nuova', () => {
    const s = applica([{ tipo: 'brano/bpm', bpm: 130 }, { tipo: 'brano/bpm', bpm: 140 }, { tipo: 'annulla' }, { tipo: 'brano/bpm', bpm: 150 }]);
    expect(s.passato).toHaveLength(1);
  });

  it('svuotare un brano già vuoto non aggiunge voci da annullare', () => {
    const s = applica([{ tipo: 'brano/svuota' }, { tipo: 'brano/svuota' }]);
    expect(s.passato).toHaveLength(1);
    expect(riduciStoria(s, { tipo: 'annulla' }).presente).toBe(brano);
  });

  it('caricare un brano uguale a quello aperto non aggiunge voci da annullare', () => {
    expect(applica([{ tipo: 'brano/carica', brano: structuredClone(brano) }]).passato).toHaveLength(0);
  });

  it('non supera la profondità massima', () => {
    const azioni = Array.from({ length: PROFONDITA + 20 }, () => ({ tipo: 'traccia/muta', voce: 'kick' }) as const);
    expect(applica(azioni).passato).toHaveLength(PROFONDITA);
  });
});

describe('leggiBrano', () => {
  it('rilegge ciò che è stato serializzato', () => {
    for (const { brano: b } of MODELLI) expect(leggiBrano(JSON.parse(JSON.stringify(b)))).toEqual(b);
  });

  it.each([
    ['null', null],
    ['testo', 'brano'],
    ['tracce mancanti', { bpm: 120, swing: 0 }],
    ['bpm non numerico', { ...brano, bpm: '120' }],
    ['una voce in meno', { ...brano, pattern: { ...brano.pattern, A: brano.pattern.A.slice(1) } }],
    ['intensità inesistente', { ...brano, pattern: { ...brano.pattern, A: brano.pattern.A.map((t) => ({ ...t, passi: Array(16).fill(3) })) } }],
  ])('rifiuta: %s', (_nome, dato) => expect(leggiBrano(dato)).toBeNull());

  it('riporta nei limiti bpm, swing e volume fuori scala', () => {
    const letto = leggiBrano({
      ...brano, bpm: 999, swing: -1, pattern: { ...brano.pattern, A: brano.pattern.A.map((t) => ({ ...t, volume: 7 })) },
    });
    expect(letto).toMatchObject({ bpm: 200, swing: 0 });
    expect(letto?.pattern.A.every((t) => t.volume === 1)).toBe(true);
  });

  it('la notazione corta si completa con silenzi', () => {
    expect(daNotazione('Xx-')).toEqual([2, 1, ...Array(14).fill(0)]);
  });
});
