import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { campioneCassa, CASSA } from '../src/audio/cassa.ts';
import { MotoreAudio } from '../src/audio/motore.ts';
import { durataPasso, type PassoPianificato } from '../src/audio/pianificatore.ts';
import type { Partenza } from '../src/audio/processore.ts';
import { BRANO_INIZIALE } from '../src/dominio/brano.ts';
import type { Brano, Intensita } from '../src/dominio/tipi.ts';

const FREQUENZA = 48_000;
const BLOCCO = 128;
const conCassa = (passi: Intensita[], bpm = 120): Brano => ({
  ...BRANO_INIZIALE, bpm,
  pattern: {
    ...BRANO_INIZIALE.pattern,
    A: BRANO_INIZIALE.pattern.A.map((t) => (t.voce === 'kick' ? { ...t, passi, volume: 1 } : t)),
  },
});
const OGNI_PASSO = Array.from({ length: 16 }, () => 2 as const);

beforeEach(() => vi.resetModules());
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

/* Il thread audio, finto: gli stessi globali e un ciclo che chiede un blocco dopo l'altro. */
async function processoreCon(brano: Brano) {
  const annunci: PassoPianificato[] = [];
  const porta = { onmessage: (_: { data: unknown }) => {}, postMessage: (p: PassoPianificato) => annunci.push(p) };
  type Classe = new (o: { processorOptions: Partenza }) => { process(i: Float32Array[][], u: Float32Array[][]): boolean };
  let Processore!: Classe;
  vi.stubGlobal('sampleRate', FREQUENZA);
  vi.stubGlobal('currentTime', 0);
  vi.stubGlobal('AudioWorkletProcessor', class { port = porta; });
  vi.stubGlobal('registerProcessor', (_: string, classe: Classe) => { Processore = classe; });
  await import('../src/audio/processore.ts');
  const p = new Processore({ processorOptions: { brano, cursore: { posizione: 0, passo: 0, tempo: 0 }, anticipo: 0.12 } });

  let blocco = 0;
  let vivo = true;
  const rendi = (secondi: number): Float32Array => {
    const blocchi = Math.round((secondi * FREQUENZA) / BLOCCO);
    const tutto = new Float32Array(blocchi * BLOCCO);
    for (let i = 0; i < blocchi; i++, blocco++) {
      vi.stubGlobal('currentTime', (blocco * BLOCCO) / FREQUENZA);
      vivo = p.process([], [[tutto.subarray(i * BLOCCO, (i + 1) * BLOCCO)]]);
    }
    return tutto;
  };
  return { annunci, rendi, invia: (data: unknown) => porta.onmessage({ data }), vivo: () => vivo };
}

describe('cassa calcolata', () => {
  it('sale in 3 ms, si spegne in 380 e fuori da lì tace', () => {
    const picco = (da: number, a: number) =>
      Math.max(...Array.from({ length: 1000 }, (_, i) => Math.abs(campioneCassa(da + ((a - da) * i) / 1000, 1))));
    expect(picco(0, 0.01)).toBeGreaterThan(0.8);
    expect(picco(0.3, CASSA.durata)).toBeLessThan(0.01);
    expect([campioneCassa(-0.001, 1), campioneCassa(CASSA.durata, 1), campioneCassa(0.1, 0)]).toEqual([0, 0, 0]);
  });
});

describe('processore', () => {
  it.each([120, 200])('a %i bpm somma tutte le casse, code sovrapposte comprese', async (bpm) => {
    const { rendi } = await processoreCon(conCassa(OGNI_PASSO, bpm));
    const reso = rendi(2);
    let scarto = 0;
    for (let i = 0; i < reso.length; i += 7) {
      let atteso = 0;
      for (let n = 0; n * durataPasso(bpm) <= i / FREQUENZA; n++) {
        atteso += campioneCassa(i / FREQUENZA - n * durataPasso(bpm), 1);
      }
      scarto = Math.max(scarto, Math.abs(atteso - reso[i]!));
    }
    // La cassa finisce a 0,0001: un campione di differenza sul bordo resta sotto quel valore.
    expect(scarto).toBeLessThan(2e-4);
  });

  it('annuncia ogni passo in anticipo, con le sole voci che non suona', async () => {
    const { rendi, annunci } = await processoreCon(conCassa(OGNI_PASSO));
    rendi(0.003);
    expect(annunci.map((a) => a.passo)).toEqual([0]);
    rendi(3.8);
    expect(annunci.map((a) => a.passo)).toEqual(annunci.map((_, i) => i % 16));
    expect(annunci.flatMap((a) => a.colpi).some((c) => c.voce === 'kick')).toBe(false);
    expect(annunci[4]!.colpi.map((c) => c.voce)).toEqual(['clap']);
  });

  it('con due pattern in sequenza la cassa tace nel secondo e riprende al giro dopo, senza perdere passi', async () => {
    const uno = conCassa(OGNI_PASSO);
    const { rendi, annunci } = await processoreCon({ ...uno, sequenza: ['A', 'B'] });
    const reso = rendi(6);
    // Un campione a metà di ogni passo: la cassa di prima, lunga 0,38 s, sfuma nei primi tre passi di B.
    const suona = (n: number) => reso.subarray(n * 6000, n * 6000 + 3000).some((v) => Math.abs(v) > 0.5);
    expect(Array.from({ length: 48 }, (_, n) => suona(n))).toEqual(Array.from({ length: 48 }, (_, n) => n < 16 || n >= 32));
    expect(annunci.slice(0, 48).map((a) => a.posizione * 16 + a.passo)).toEqual(Array.from({ length: 48 }, (_, n) => n % 32));
  });

  it('non pianifica a ogni blocco: circa una volta per passo', async () => {
    let chiamate = 0;
    vi.doMock('../src/audio/pianificatore.ts', async (originale) => {
      const vero = await originale<typeof import('../src/audio/pianificatore.ts')>();
      return { ...vero, pianifica: (...a: Parameters<typeof vero.pianifica>) => { chiamate++; return vero.pianifica(...a); } };
    });
    const { rendi } = await processoreCon(conCassa(OGNI_PASSO));
    vi.doUnmock('../src/audio/pianificatore.ts');
    rendi(2);
    expect(chiamate).toBeGreaterThan(15);
    expect(chiamate).toBeLessThan(20);
  });

  it('un cambio di tempo vale dal prossimo passo e Ferma libera il nodo', async () => {
    const { rendi, annunci, invia, vivo } = await processoreCon(conCassa(OGNI_PASSO));
    rendi(0.2);
    invia(conCassa(OGNI_PASSO, 60));
    rendi(0.8);
    const tempi = annunci.map((a) => a.tempo);
    expect(tempi.at(-1)! - tempi.at(-2)!).toBeCloseTo(durataPasso(60), 9);
    invia('ferma');
    rendi(0.05);
    expect(vivo()).toBe(true);
    rendi(0.1);
    expect(vivo()).toBe(false);
  });
});

describe('motore', () => {
  /* Basta un contesto i cui nodi accettano qualunque chiamata: qui conta solo chi scandisce il tempo. */
  function creaMotore(addModule?: () => Promise<void>) {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const nodi: { connect: ReturnType<typeof vi.fn>; port: { onmessage: unknown; postMessage: ReturnType<typeof vi.fn> }; onprocessorerror: () => void }[] = [];
    vi.stubGlobal('AudioWorkletNode', class {
      port = { onmessage: null, postMessage: vi.fn() };
      onprocessorerror = () => {};
      constructor() { nodi.push(this); }
      connect = vi.fn();
    });
    const nodo = (): object => new Proxy({}, {
      get: (_, nome) => (nome === 'gain' || nome === 'frequency' ? nodo() : nome === 'connect' ? (altro: object) => altro : () => {}),
      set: () => true,
    });
    const ctx = {
      currentTime: 0, state: 'running', destination: {}, audioWorklet: addModule && { addModule },
      createGain: nodo, createDynamicsCompressor: nodo, createAnalyser: nodo, createOscillator: nodo,
      createBufferSource: nodo, createBiquadFilter: nodo, sampleRate: 100,
      createBuffer: () => ({ getChannelData: () => new Float32Array(100) }),
    };
    return { motore: new MotoreAudio(BRANO_INIZIALE, () => ctx as unknown as AudioContext), nodi, ctx };
  }

  it('col processore non crea timer, gli passa il brano e lo ferma', async () => {
    const { motore, nodi } = creaMotore(async () => {});
    await motore.avvia();
    expect([nodi.length, vi.getTimerCount()]).toEqual([1, 0]);
    expect(nodi[0]!.connect).toHaveBeenCalledTimes(1);
    motore.aggiorna(conCassa(OGNI_PASSO));
    motore.ferma();
    expect(nodi[0]!.port.postMessage.mock.calls.map(([c]) => c)).toEqual([conCassa(OGNI_PASSO), 'ferma']);
    expect(nodi[0]!.port.onmessage).toBeNull();
  });

  it('gli annunci scaduti durante un blocco non suonano in ritardo tutti insieme', async () => {
    const { motore, nodi, ctx } = creaMotore(async () => {});
    await motore.avvia();
    const suonati = vi.spyOn(ctx, 'createBufferSource');
    const annuncia = nodi[0]!.port.onmessage as (e: { data: PassoPianificato }) => void;
    const passo = (tempo: number) => ({ data: { posizione: 0, passo: 0, tempo, colpi: [{ voce: 'hat' as const, tempo, guadagno: 1 }] } });
    ctx.currentTime = 1;
    annuncia(passo(0.7));
    annuncia(passo(0.9));
    expect(suonati).not.toHaveBeenCalled();
    annuncia(passo(1.1));
    expect(suonati).toHaveBeenCalledTimes(1);
    motore.ferma();
  });

  it.each([
    ['manca', undefined],
    ['non si carica', async () => { throw new Error('404'); }],
  ])('se il worklet %s torna al timer', async (_, addModule) => {
    const { motore, nodi } = creaMotore(addModule);
    await motore.avvia();
    expect([nodi.length, vi.getTimerCount()]).toEqual([0, 1]);
    expect(motore.istantanea().inRiproduzione).toBe(true);
    motore.ferma();
  });

  it('se il processore si rompe si ferma, e il prossimo Avvia usa il timer', async () => {
    const { motore, nodi } = creaMotore(async () => {});
    await motore.avvia();
    nodi[0]!.onprocessorerror();
    expect(motore.istantanea().inRiproduzione).toBe(false);
    await motore.avvia();
    expect([nodi.length, vi.getTimerCount()]).toEqual([1, 1]);
    motore.ferma();
  });
});
