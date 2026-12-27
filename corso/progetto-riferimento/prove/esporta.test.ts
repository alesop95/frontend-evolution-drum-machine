import { describe, expect, it } from 'vitest';
import { pianoDi } from '../src/audio/esporta.ts';
import { durataPasso } from '../src/audio/pianificatore.ts';
import { scriviWav } from '../src/audio/wav.ts';
import { BRANO_INIZIALE } from '../src/dominio/brano.ts';
import { BPM_MAX, BPM_MIN } from '../src/dominio/tipi.ts';

describe('file WAV', () => {
  const vista = new DataView(scriviWav(new Float32Array(96_000), 48_000));
  const testo = (da: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => vista.getUint8(da + i)));

  it('un giro a 120 bpm, mono a 48 kHz, occupa 192.044 byte', () => expect(vista.byteLength).toBe(192_044));

  it('ogni campo dell\'intestazione è al suo posto', () => {
    expect([testo(0), testo(8), testo(12), testo(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data']);
    expect({
      riff: vista.getUint32(4, true), fmt: vista.getUint32(16, true), formato: vista.getUint16(20, true),
      canali: vista.getUint16(22, true), frequenza: vista.getUint32(24, true), alSecondo: vista.getUint32(28, true),
      blocco: vista.getUint16(32, true), bit: vista.getUint16(34, true), dati: vista.getUint32(40, true),
    }).toEqual({
      riff: 192_036, fmt: 16, formato: 1, canali: 1, frequenza: 48_000, alSecondo: 96_000,
      blocco: 2, bit: 16, dati: 192_000,
    });
  });

  it('i valori oltre 1 si fermano al massimo e non cambiano segno', () => {
    const file = new DataView(scriviWav(new Float32Array([0, 1, 1.5, -1, -1.5, 0.5]), 48_000));
    const letti = [0, 1, 2, 3, 4, 5].map((i) => file.getInt16(44 + i * 2, true));
    expect(letti).toEqual([0, 32767, 32767, -32767, -32767, 16384]);
  });
});

describe('piano dell\'esportazione', () => {
  it('a ogni tempo contiene giri interi, senza il primo passo del giro dopo', () => {
    for (let bpm = BPM_MIN; bpm <= BPM_MAX; bpm++) {
      for (const swing of [0, 0.5]) {
        const brano = { ...BRANO_INIZIALE, bpm, swing };
        expect(pianoDi(brano, 'coda').passi).toHaveLength(16);
        expect(pianoDi(brano, 'ciclo').passi).toHaveLength(32);
      }
    }
  });

  it('il ciclo dura un giro esatto, la forma con la coda 0,4 secondi in più', () => {
    const giro = 16 * durataPasso(BRANO_INIZIALE.bpm);
    expect(pianoDi(BRANO_INIZIALE, 'ciclo')).toMatchObject({ inizio: giro, durata: giro });
    expect(pianoDi(BRANO_INIZIALE, 'coda')).toMatchObject({ inizio: 0, durata: giro + 0.4 });
  });
});
