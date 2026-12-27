import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MotoreAudio } from '../src/audio/motore.ts';
import { durataPasso, pianifica } from '../src/audio/pianificatore.ts';
import { quantizza } from '../src/audio/quantizza.ts';
import { BRANO_INIZIALE } from '../src/dominio/brano.ts';
import type { Brano } from '../src/dominio/tipi.ts';
import { contestoMuto } from './contesto.ts';

/* A 120 bpm un passo dura 0,125 s: valori esatti in binario, quindi i confini si provano sul punto. */
const dritto = { bpm: 120, swing: 0, sequenza: ['A'] } as const;
const mosso = { ...dritto, swing: 0.5 };
const da = (passo: number, tempo: number, posizione = 0) => ({ posizione, passo, tempo });

describe('quantizza', () => {
  it.each([
    [10, 0], [10.062, 0], [10.0625, 1], [10.063, 1], [10.1875, 2],
  ])('senza swing il confine sta a metà: %f s va nel passo %i', (tempo, passo) =>
    expect(quantizza(tempo, da(0, 10), dritto).passo).toBe(passo));

  it.each([
    ['dal passo 15', da(15, 1.875)],
    ['dal passo 0 già annunciato', da(0, 2)],
  ])('un colpo poco prima del passo 0 è del giro dopo, contando %s', (_, riferimento) => {
    expect(quantizza(1.99, riferimento, dritto).passo).toBe(0);
    expect(quantizza(1.93, riferimento, dritto).passo).toBe(15);
  });

  it('al confine fra due pattern cambia anche la posizione, e dopo l\'ultima si torna alla prima', () => {
    const tre = { ...dritto, sequenza: ['A', 'A', 'B'] } as const;
    expect(quantizza(1.99, da(15, 1.875, 1), tre)).toEqual({ posizione: 2, passo: 0 });
    expect(quantizza(1.99, da(15, 1.875, 2), tre)).toEqual({ posizione: 0, passo: 0 });
    expect(quantizza(1.93, da(0, 2, 0), tre)).toEqual({ posizione: 2, passo: 15 });
  });

  it.each([
    ['in battere', da(0, 0)],
    ['in levare, che è già spostato', da(1, 0.1875)],
  ])('con lo swing i confini si spostano, contando da un passo %s', (_, riferimento) => {
    // I passi 0, 1 e 2 suonano a 0, 0,1875 e 0,25: i confini cadono a 0,09375 e 0,21875.
    const passi = [0.0937, 0.0938, 0.2187, 0.2188].map((t) => quantizza(t, riferimento, mosso).passo);
    expect(passi).toEqual([0, 1, 1, 2]);
  });

  it('trova sempre il passo che il pianificatore suona più vicino', () => {
    for (const bpm of [60, 97, 120, 200]) {
      for (const swing of [0, 0.17, 0.33, 0.5]) {
        const brano: Brano = { ...BRANO_INIZIALE, bpm, swing, sequenza: ['A', 'B'] };
        const { passi } = pianifica(brano, { posizione: 0, passo: 0, tempo: 0 }, 0, 40 * durataPasso(bpm));
        for (let t = 0; t < 32 * durataPasso(bpm); t += 0.0071) {
          const vicino = passi.reduce((a, b) => (Math.abs(b.tempo - t) <= Math.abs(a.tempo - t) ? b : a));
          for (const n of [0, 7, 20]) {
            expect(quantizza(t, passi[n]!, brano)).toEqual({ posizione: vicino.posizione, passo: vicino.passo });
          }
        }
      }
    }
  });
});

describe('il passo vicino a un istante della pagina', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => {});
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  /* Il primo passo cade a 0,05 s; alla sveglia di 0,3 s sono annunciati i passi fino al terzo. */
  async function inRiproduzione(altro: object) {
    const ctx = { ...contestoMuto(), ...altro };
    const motore = new MotoreAudio(BRANO_INIZIALE, () => ctx as unknown as AudioContext);
    await motore.avvia();
    ctx.currentTime = 0.3;
    vi.advanceTimersByTime(25);
    return { motore, ctx };
  }

  it('da fermo non c\'è una griglia a cui riferirsi', async () => {
    const motore = new MotoreAudio(BRANO_INIZIALE, () => contestoMuto() as unknown as AudioContext);
    expect(motore.passoVicino(0)).toBeNull();
    await motore.avvia();
    motore.ferma();
    expect(motore.passoVicino(0)).toBeNull();
  });

  it('usa ciò che si sente in quell\'istante, latenza compresa', async () => {
    // Alle casse, all'istante 5000 della pagina, arriva il campione 0,175: il passo 1.
    const { motore } = await inRiproduzione({ getOutputTimestamp: () => ({ contextTime: 0.175, performanceTime: 5000 }) });
    expect(motore.passoVicino(5000)).toEqual({ posizione: 0, passo: 1 });
    expect(motore.passoVicino(5000 + 70)).toEqual({ posizione: 0, passo: 2 });
    expect(motore.passoVicino(5000 - 70)).toEqual({ posizione: 0, passo: 0 });
  });

  it.each([
    ['manca', {}],
    ['non ha ancora valori', { getOutputTimestamp: () => ({ contextTime: 0, performanceTime: 0 }) }],
  ])('se getOutputTimestamp %s toglie la latenza dichiarata', async (_, altro) => {
    const { motore } = await inRiproduzione({ ...altro, outputLatency: 0.125 });
    const adesso = performance.now();
    expect(motore.passoVicino(adesso)).toEqual({ posizione: 0, passo: 1 }); // 0,3 - 0,125 = 0,175
    expect(motore.passoVicino(adesso - 125)).toEqual({ posizione: 0, passo: 0 });
  });

  it.each([
    ['il tempo', { bpm: 60 }, { bpm: 200 }, 0.7, 0, { posizione: 0, passo: 3 }],
    ['il tempo, con la latenza', { bpm: 60 }, { bpm: 200 }, 0.7, 0.2, { posizione: 0, passo: 2 }],
    ['lo swing', { bpm: 60 }, { swing: 0.5 }, 0.2, 0.05, { posizione: 0, passo: 0 }],
    ['la sequenza', { bpm: 120 }, { sequenza: ['A', 'B'] }, 1.95, 0, { posizione: 0, passo: 15 }],
  ] as const)('cambiare %s non sposta i passi che si stanno già sentendo', async (_, prima, dopo, secondi, outputLatency, atteso) => {
    const brano: Brano = { ...BRANO_INIZIALE, ...prima };
    const ctx = { ...contestoMuto(), outputLatency };
    const motore = new MotoreAudio(brano, () => ctx as unknown as AudioContext);
    await motore.avvia();
    const scorri = (volte: number) => { for (let i = 0; i < volte; i++) { ctx.currentTime += 0.025; vi.advanceTimersByTime(25); } };
    scorri(Math.round(secondi / 0.025));
    expect(motore.passoVicino(performance.now())).toEqual(atteso);
    motore.aggiorna({ ...brano, ...dopo });
    expect(motore.passoVicino(performance.now())).toEqual(atteso);
    // Un evento consegnato in ritardo: nel frattempo sono stati annunciati passi col brano nuovo.
    scorri(12);
    expect(motore.passoVicino(performance.now() - 300)).toEqual(atteso);
  });

  it('prima che si senta il primo passo non registra nella coda del giro', async () => {
    const { motore } = await inRiproduzione({ getOutputTimestamp: () => ({ contextTime: 0.05, performanceTime: 5000 }) });
    expect(motore.passoVicino(5000 - 40)).toEqual({ posizione: 0, passo: 0 });
    expect(motore.passoVicino(5000 - 200)).toBeNull();
  });
});
