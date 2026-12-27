import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INTERVALLO_MS, MotoreAudio } from '../src/audio/motore.ts';
import { BRANO_INIZIALE, PATTERN_VUOTO } from '../src/dominio/brano.ts';

/*
 * Contesto finto: registra gli istanti passati a start(). Un Proxy risponde a qualunque metodo di
 * costruzione dei nodi, così la prova non dipende da quali nodi usa la sintesi.
 */
function contestoFinto(stato: AudioContextState = 'running') {
  const avvii: number[] = [];
  const nodo = (): object => new Proxy({}, {
    get: (_, nome) => {
      if (nome === 'connect') return (altro: object) => altro;
      if (nome === 'start') return (t: number) => avvii.push(t);
      if (nome === 'gain' || nome === 'frequency') return nodo();
      return () => {};
    },
    set: () => true,
  });
  const ctx = {
    currentTime: 0, sampleRate: 100, state: stato, outputLatency: 0, destination: {},
    resume: vi.fn(async () => { ctx.state = 'running'; }),
    createBuffer: () => ({ getChannelData: () => new Float32Array(100) }),
    createGain: nodo, createOscillator: nodo, createBufferSource: nodo,
    createBiquadFilter: nodo, createDynamicsCompressor: nodo, createAnalyser: nodo,
  };
  return { ctx, avvii };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => setTimeout(f, 16));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

function crea(stato?: AudioContextState) {
  const { ctx, avvii } = contestoFinto(stato);
  const fabbrica = vi.fn(() => ctx as unknown as AudioContext);
  const motore = new MotoreAudio(BRANO_INIZIALE, fabbrica);
  const scorri = (ms: number) => {
    for (let i = 0; i < ms / INTERVALLO_MS; i++) {
      ctx.currentTime += INTERVALLO_MS / 1000;
      vi.advanceTimersByTime(INTERVALLO_MS);
    }
  };
  return { motore, ctx, avvii, fabbrica, scorri };
}

describe('MotoreAudio', () => {
  it('non crea il contesto prima di un gesto e lo crea una volta sola', async () => {
    const { motore, fabbrica } = crea();
    expect(fabbrica).not.toHaveBeenCalled();
    await motore.avvia();
    motore.ferma();
    await motore.avvia();
    expect(fabbrica).toHaveBeenCalledTimes(1);
    motore.ferma();
  });

  it('programma i colpi nel futuro, mai nel passato', async () => {
    const { motore, avvii, ctx, scorri } = crea();
    const avviati: boolean[] = [];
    const spingi = avvii.push.bind(avvii);
    avvii.push = (t: number) => { avviati.push(t >= ctx.currentTime); return spingi(t); };
    await motore.avvia();
    scorri(1000);
    expect(avvii.length).toBeGreaterThan(4);
    expect(avviati.every(Boolean)).toBe(true);
    motore.ferma();
  });

  it('pubblica il passo udibile e torna a -1 quando si ferma', async () => {
    const { motore, scorri } = crea();
    const visti: number[] = [];
    motore.iscrivi(() => visti.push(motore.istantanea().passo));
    await motore.avvia();
    scorri(500);
    motore.ferma();
    expect(visti).toEqual([-1, 0, 1, 2, 3, -1]);
  });

  it('una modifica durante la riproduzione si sente dal passo dopo', async () => {
    const { motore, avvii, scorri } = crea();
    await motore.avvia();
    const giaProgrammati = avvii.length;
    motore.aggiorna({ ...BRANO_INIZIALE, pattern: { ...BRANO_INIZIALE.pattern, A: PATTERN_VUOTO } });
    scorri(2000);
    expect(giaProgrammati).toBeGreaterThan(0);
    expect(avvii).toHaveLength(giaProgrammati);
    motore.ferma();
  });

  it('sveglia un contesto nato sospeso', async () => {
    const { motore, ctx } = crea('suspended');
    await motore.avvia();
    expect(ctx.resume).toHaveBeenCalledTimes(1);
    motore.ferma();
  });

  it('chi si è disiscritto non riceve più nulla', async () => {
    const { motore } = crea();
    const spia = vi.fn();
    motore.iscrivi(spia)();
    await motore.avvia();
    motore.ferma();
    expect(spia).not.toHaveBeenCalled();
  });

  it('l\'istantanea conserva l\'identità finché non cambia', async () => {
    const { motore } = crea();
    expect(motore.istantanea()).toBe(motore.istantanea());
    motore.ferma();
    expect(motore.istantanea()).toBe(motore.istantanea());
  });

  it('fermato durante l\'attesa di resume non riparte da solo', async () => {
    const { motore, avvii, scorri } = crea('suspended');
    const avvio = motore.avvia();
    motore.ferma();
    await avvio;
    scorri(300);
    expect(avvii).toEqual([]);
    expect(motore.istantanea().inRiproduzione).toBe(false);
  });

  it('se il contesto non nasce torna fermo e propaga l\'errore', async () => {
    const motore = new MotoreAudio(BRANO_INIZIALE, () => { throw new Error('assente'); });
    await expect(motore.avvia()).rejects.toThrow('assente');
    expect(motore.istantanea()).toEqual({ inRiproduzione: false, posizione: -1, passo: -1 });
  });

  it('dopo Ferma non riapre l\'uscita che contiene ancora colpi programmati', async () => {
    const { motore, ctx } = crea();
    // Per ogni GainNode si ricorda se lascia passare il suono e, a ogni connect, dove porta.
    const aperto = new Map<object, boolean>();
    const collegati: object[] = [];
    ctx.createGain = () => {
      const imposta = (valore: number) => { aperto.set(nodo, valore > 0); };
      const nodo = {
        gain: {
          setValueAtTime: imposta, setTargetAtTime: imposta, cancelScheduledValues: () => {},
          linearRampToValueAtTime: () => {}, exponentialRampToValueAtTime: () => {},
        },
        connect: (altro: object) => { collegati.push(altro); return altro; },
      };
      aperto.set(nodo, true);
      return nodo;
    };
    await motore.avvia();
    const prima = [...aperto.keys()][0]!;
    motore.ferma();
    expect(aperto.get(prima)).toBe(false);

    await motore.prova('hat', 1);
    expect(aperto.get(prima)).toBe(false);
    expect(aperto.get(collegati.at(-1)!)).toBe(true);

    await motore.avvia();
    expect(aperto.get(prima)).toBe(false);

    // Ferma arriva mentre l'ascolto aspetta resume: il colpo va comunque sull'uscita nuova.
    ctx.state = 'suspended';
    const ascolto = motore.prova('hat', 1);
    motore.ferma();
    await ascolto;
    expect(aperto.get(collegati.at(-1)!)).toBe(true);
  });

  it('Avvia, Ferma e Avvia durante l\'attesa di resume lasciano un solo timer', async () => {
    const { motore, scorri, avvii } = crea('suspended');
    const primo = motore.avvia();
    motore.ferma();
    await Promise.all([primo, motore.avvia()]);
    expect(vi.getTimerCount()).toBe(2); // il timer del motore e un fotogramma
    motore.ferma();
    avvii.length = 0;
    scorri(300);
    expect(avvii).toEqual([]);
  });

  it('tornando dopo un\'ora in secondo piano la testina si riallinea senza bloccare la pagina', async () => {
    // In secondo piano requestAnimationFrame si ferma, mentre il timer continua a pianificare.
    let fotogramma = () => {};
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => { fotogramma = f; return 1; });
    const { motore, scorri } = crea();
    await motore.avvia();
    scorri(3_600_000);
    vi.useRealTimers();
    const inizio = performance.now();
    fotogramma();
    // Con shift() su una coda così lunga ogni rimozione può spostare tutto il resto: si arriva a secondi.
    expect(performance.now() - inizio).toBeLessThan(200);
    expect(motore.istantanea().passo).toBe(15);
    motore.ferma();
  });

  it('la testina aspetta la latenza di uscita', async () => {
    const { motore, ctx, scorri } = crea();
    ctx.outputLatency = 0.2;
    await motore.avvia();
    scorri(200);
    expect(motore.istantanea().passo).toBe(-1);
    scorri(100);
    expect(motore.istantanea().passo).toBe(0);
    motore.ferma();
  });
});
