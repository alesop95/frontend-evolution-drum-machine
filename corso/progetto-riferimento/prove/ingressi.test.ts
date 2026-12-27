import { describe, expect, it } from 'vitest';
import { BRANO_INIZIALE } from '../src/dominio/brano.ts';
import { leggiNota, TASTI, voceDelTasto } from '../src/dominio/ingressi.ts';
import { riduci } from '../src/dominio/riduttore.ts';
import { nuovaStoria, riduciStoria } from '../src/dominio/storia.ts';
import { VOCI } from '../src/dominio/tipi.ts';

describe('tasti', () => {
  it('sei tasti diversi, uno per voce, anche col blocco maiuscole', () => {
    expect(new Set(Object.values(TASTI)).size).toBe(VOCI.length);
    for (const voce of VOCI) {
      expect(voceDelTasto(TASTI[voce])).toBe(voce);
      expect(voceDelTasto(TASTI[voce].toLowerCase())).toBe(voce);
    }
    expect(['z', 'Enter', ' ', 'ArrowLeft'].map(voceDelTasto)).toEqual([null, null, null, null]);
  });
});

describe('messaggi MIDI', () => {
  const nota = (...byte: number[]) => leggiNota(new Uint8Array(byte));

  it('Note On su qualunque canale, con la velocità che decide l\'accento', () => {
    expect(nota(0x90, 36, 64)).toEqual({ voce: 'kick', intensita: 1 });
    expect(nota(0x99, 38, 127)).toEqual({ voce: 'snare', intensita: 2 });
    expect([99, 100].map((v) => nota(0x90, 42, v)?.intensita)).toEqual([1, 2]);
  });

  it('Note On con velocità 0 è un Note Off', () => expect(nota(0x90, 36, 0)).toBeNull());

  it.each([
    ['Note Off', [0x80, 36, 64]],
    ['un controllo', [0xb0, 36, 64]],
    ['il clock', [0xf8]],
    ['una nota senza voce', [0x90, 100, 64]],
    ['un messaggio troncato', [0x90, 36]],
    ['un messaggio vuoto', []],
  ])('ignora %s', (_, byte) => expect(nota(...byte)).toBeNull());

  it('ignora un evento senza dati', () => expect(leggiNota(null)).toBeNull());
});

describe('registrare un colpo', () => {
  const colpo = (passo: number, intensita: 1 | 2) => ({ tipo: 'passo/registra', pattern: 'A', voce: 'kick', passo, intensita }) as const;
  const kick = (brano: typeof BRANO_INIZIALE, passo: number) => brano.pattern.A[0]!.passi[passo];

  it('accende il passo con l\'intensità suonata', () => {
    expect(kick(riduci(BRANO_INIZIALE, colpo(3, 1)), 3)).toBe(1);
    expect(kick(riduci(riduci(BRANO_INIZIALE, colpo(3, 1)), colpo(3, 2)), 3)).toBe(2);
  });

  it('non abbassa un accento, e un colpo che non cambia nulla non è una voce da annullare', () => {
    expect(riduci(BRANO_INIZIALE, colpo(0, 1))).toBe(BRANO_INIZIALE);
    expect(riduci(BRANO_INIZIALE, colpo(16, 1))).toBe(BRANO_INIZIALE);
    expect(riduciStoria(nuovaStoria(BRANO_INIZIALE), colpo(0, 2)).passato).toHaveLength(0);
  });

  it('ogni colpo è una voce da annullare', () => {
    const storia = [colpo(1, 1), colpo(2, 1)].reduce(riduciStoria, nuovaStoria(BRANO_INIZIALE));
    expect(riduciStoria(storia, { tipo: 'annulla' }).presente.pattern.A[0]!.passi.slice(1, 3)).toEqual([1, 0]);
  });
});
