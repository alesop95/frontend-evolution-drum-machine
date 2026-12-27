import { describe, expect, it } from 'vitest';
import { MODELLI } from '../src/dominio/brano.ts';
import { codifica, decodifica, TOLLERANZA } from '../src/dominio/codifica.ts';
import { BPM_MAX, BPM_MIN, NOMI_PATTERN, PASSI, SEQUENZA_MAX, SWING_MAX, VOCI, type Brano, type Intensita, type Pattern } from '../src/dominio/tipi.ts';

/* Generatore con seme: i brani sono a caso, ma una prova rossa si può rieseguire identica. */
function generatore(seme: number) {
  let stato = seme;
  return () => {
    stato = (Math.imul(stato, 1664525) + 1013904223) >>> 0;
    return stato / 2 ** 32;
  };
}
function branoACaso(caso: () => number): Brano {
  const pattern = (): Pattern => VOCI.map((voce) => ({
    voce,
    passi: Array.from({ length: PASSI }, () => Math.floor(caso() * 3) as Intensita),
    volume: caso(),
    muta: caso() < 0.5,
  }));
  const nome = () => NOMI_PATTERN[Math.floor(caso() * NOMI_PATTERN.length)]!;
  return {
    bpm: BPM_MIN + Math.floor(caso() * (BPM_MAX - BPM_MIN + 1)),
    swing: caso() * SWING_MAX,
    pattern: { A: pattern(), B: pattern(), C: pattern(), D: pattern() },
    sequenza: [nome(), ...Array.from({ length: Math.floor(caso() * SEQUENZA_MAX) }, nome)],
  };
}
function apri(testo: string): Brano {
  const lettura = decodifica(testo);
  if ('errore' in lettura) throw new Error(lettura.errore);
  return lettura.brano;
}
/* Riscrive un byte del codice: serve a costruire dati che `codifica` non produrrebbe mai. */
function conByte(testo: string, indice: number, valore: number): string {
  const byte = [...atob(testo.replaceAll('-', '+').replaceAll('_', '/'))];
  byte[indice] = String.fromCharCode(valore);
  return btoa(byte.join('')).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
const VALIDO = codifica(MODELLI[1].brano);
const CATENA = codifica({ ...MODELLI[1].brano, sequenza: ['A', 'A', 'B', 'A'] });

describe('ritmo in un codice', () => {
  it.each(MODELLI)('$nome torna identico, in 46 caratteri', ({ brano }) => {
    expect(codifica(brano)).toMatch(/^[A-Za-z0-9_-]{46}$/);
    expect(apri(codifica(brano))).toEqual(brano);
  });

  it('tutti i valori che l\'interfaccia può produrre tornano esatti', () => {
    const { brano } = MODELLI[0];
    for (let c = 0; c <= 100; c++) {
      const scelto = {
        ...brano, swing: Math.min(c, 50) / 100,
        pattern: { ...brano.pattern, A: brano.pattern.A.map((t) => ({ ...t, volume: Number((c / 100).toFixed(2)) })) },
      };
      expect(apri(codifica(scelto))).toEqual(scelto);
    }
  });

  it('mille brani a caso tornano uguali, entro la tolleranza per swing e volumi', () => {
    const caso = generatore(22);
    const tracce = (b: Brano) => NOMI_PATTERN.flatMap((nome) => b.pattern[nome]);
    for (let n = 0; n < 1000; n++) {
      const brano = branoACaso(caso);
      const letto = apri(codifica(brano));
      const discreti = (b: Brano) => [b.bpm, b.sequenza, tracce(b).map((t) => [t.voce, t.passi, t.muta])];
      expect(discreti(letto)).toEqual(discreti(brano));
      const continui = (b: Brano) => [b.swing, ...tracce(b).map((t) => t.volume)];
      continui(letto).forEach((v, i) =>
        expect(Math.abs(v - continui(brano)[i]!)).toBeLessThanOrEqual(TOLLERANZA + Number.EPSILON));
    }
  });

  it('con più pattern o una sequenza usa la versione 2, in 176 caratteri', () => {
    expect(CATENA).toHaveLength(176);
    expect(apri(CATENA).sequenza).toEqual(['A', 'A', 'B', 'A']);
  });

  it.each([['1', VALIDO], ['2', CATENA]])('rifiuta un codice della versione %s troncato a qualunque lunghezza', (_, codice) => {
    for (let n = 0; n < codice.length; n++) expect(decodifica(codice.slice(0, n))).toHaveProperty('errore');
  });

  it.each([
    ['un carattere estraneo', VALIDO.slice(0, 10) + '!' + VALIDO.slice(11), 'incompleto'],
    ['uno spazio, che atob ignorerebbe', VALIDO.slice(0, 10) + ' ' + VALIDO.slice(10), 'incompleto'],
    ['caratteri in più', VALIDO + 'AAAA', 'incompleto'],
    ['una versione ignota', conByte(VALIDO, 0, 3), 'versione'],
    ['il valore 3 in un passo', conByte(VALIDO, 10, 0b11), 'ammessi'],
    ['un tempo fuori scala', conByte(VALIDO, 1, 201), 'ammessi'],
    ['un volume oltre il massimo', conByte(VALIDO, 3, 101), 'ammessi'],
    ['una settima traccia muta', conByte(VALIDO, 9, 0b1000000), 'ammessi'],
    ['una sequenza vuota', conByte(CATENA, 127, 0), 'ammessi'],
    ['una sequenza troppo lunga', conByte(CATENA, 127, 17), 'ammessi'],
    ['un pattern oltre la fine della sequenza', conByte(CATENA, 129, 1), 'ammessi'],
    ['il valore 3 nel quarto pattern', conByte(CATENA, 126, 0b11), 'ammessi'],
  ])('rifiuta %s e dice perché', (_, testo, motivo) => {
    const lettura = decodifica(testo);
    expect('errore' in lettura && lettura.errore).toContain(motivo);
  });
});
