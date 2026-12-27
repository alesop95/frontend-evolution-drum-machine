import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pianoDi } from '../src/audio/esporta.ts';
import { INTERVALLO_MS, MotoreAudio } from '../src/audio/motore.ts';
import { durataPasso, pianifica, type Cursore, type PassoPianificato } from '../src/audio/pianificatore.ts';
import { BRANO_INIZIALE, daNotazione, leggiBrano, MODELLI } from '../src/dominio/brano.ts';
import { codifica, decodifica } from '../src/dominio/codifica.ts';
import { riduci } from '../src/dominio/riduttore.ts';
import { nuovaStoria, riduciStoria, type AzioneStoria } from '../src/dominio/storia.ts';
import { BPM_MAX, BPM_MIN, SEQUENZA_MAX, type Brano, type Pattern, type Sequenza, type Voce } from '../src/dominio/tipi.ts';
import { contestoMuto } from './contesto.ts';

const solo = (voce: Voce): Pattern =>
  BRANO_INIZIALE.pattern.A.map((t) => ({ ...t, passi: daNotazione(t.voce === voce ? 'X'.repeat(16) : '') }));
/* Il brano del criterio: A soltanto cassa, B soltanto rullante, su tutti i passi. */
const AB: Brano = {
  ...BRANO_INIZIALE, bpm: 120, pattern: { ...BRANO_INIZIALE.pattern, A: solo('kick'), B: solo('snare') }, sequenza: ['A', 'B'],
};
const conSequenza = (...sequenza: Sequenza): Brano => ({ ...AB, sequenza });

function simula(brano: Brano, risvegli: number[]): PassoPianificato[] {
  let cursore: Cursore = { posizione: 0, passo: 0, tempo: 0 };
  return risvegli.flatMap((adesso) => {
    const esito = pianifica(brano, cursore, adesso, adesso + 0.12);
    cursore = esito.cursore;
    return esito.passi;
  });
}
const REGOLARE = Array.from({ length: 160 }, (_, i) => i * 0.025);
/* Risvegli da 5 a 115 ms di distanza, sempre dentro i 120 ms di anticipo. */
const IRREGOLARE = [0];
for (let i = 0; IRREGOLARE.at(-1)! < 4; i++) IRREGOLARE.push(IRREGOLARE.at(-1)! + [0.115, 0.005, 0.09, 0.11, 0.03][i % 5]!);

describe('la sequenza nel pianificatore', () => {
  it.each([['regolare', REGOLARE], ['irregolare entro il margine', IRREGOLARE]])('A B in quattro secondi, timer %s', (_, risvegli) => {
    const passi = simula(AB, risvegli).filter((p) => p.tempo < 4 - 1e-9);
    expect(passi.flatMap((p) => p.colpi.map((c) => c.voce))).toEqual([...Array(16).fill('kick'), ...Array(16).fill('snare')]);
    expect(passi.map((p) => [p.posizione, p.passo])).toEqual(passi.map((_, i) => [Math.floor(i / 16), i % 16]));
    passi.forEach((p, i) => expect(p.tempo).toBeCloseTo(i * 0.125, 9));
  });

  it('A A B A ripassa da capo dopo l\'ultima posizione', () => {
    const risvegli = Array.from({ length: 400 }, (_, i) => i * 0.025);
    const battute = simula(conSequenza('A', 'A', 'B', 'A'), risvegli).filter((p) => p.passo === 0);
    expect(battute.map((p) => p.colpi[0]!.voce)).toEqual(['kick', 'kick', 'snare', 'kick', 'kick', 'kick']);
  });

  it('se la sequenza si accorcia sotto la posizione corrente riparte dalla prima, senza perdere la griglia', () => {
    const { passi, cursore } = pianifica(AB, { posizione: 5, passo: 15, tempo: 1 }, 1, 1.2);
    expect(passi).toMatchObject([{ posizione: 0, passo: 15, tempo: 1 }, { posizione: 1, passo: 0, tempo: 1.125 }]);
    expect(cursore).toEqual({ posizione: 1, passo: 1, tempo: 1.25 });
  });

  it('un pattern accodato dopo l\'ultimo passo, ma prima del giro nuovo, entra subito', () => {
    const { cursore } = pianifica(AB, { posizione: 1, passo: 15, tempo: 0 }, 0, 0.12);
    const { passi } = pianifica(conSequenza('A', 'B', 'C'), cursore, 0.1, 0.22);
    expect(passi).toMatchObject([{ posizione: 2, passo: 0 }]);
  });

  it('l\'esportazione contiene l\'intera sequenza a ogni tempo', () => {
    const lunga = conSequenza('A', ...Array.from({ length: SEQUENZA_MAX - 1 }, () => 'B' as const));
    for (let bpm = BPM_MIN; bpm <= BPM_MAX; bpm++) {
      const giro = SEQUENZA_MAX * 16 * durataPasso(bpm);
      const ciclo = pianoDi({ ...lunga, bpm }, 'ciclo');
      expect(ciclo.passi).toHaveLength(2 * SEQUENZA_MAX * 16);
      expect(ciclo).toMatchObject({ inizio: giro, durata: giro });
      expect(pianoDi({ ...lunga, bpm }, 'coda').passi).toHaveLength(SEQUENZA_MAX * 16);
    }
  });
});

describe('la sequenza nel motore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => setTimeout(f, 16));
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('l\'istantanea dice la posizione che si sente e Ferma la azzera', async () => {
    const ctx = contestoMuto();
    const motore = new MotoreAudio(AB, () => ctx as unknown as AudioContext);
    const viste = new Set<string>();
    motore.iscrivi(() => { const { posizione, passo } = motore.istantanea(); viste.add(`${posizione}/${passo}`); });
    await motore.avvia();
    for (let i = 0; i < 4200 / INTERVALLO_MS; i++) {
      ctx.currentTime += INTERVALLO_MS / 1000;
      vi.advanceTimersByTime(INTERVALLO_MS);
    }
    expect([...viste].slice(0, 33)).toEqual(['-1/-1', ...Array.from({ length: 32 }, (_, i) => `${Math.floor(i / 16)}/${i % 16}`)]);
    // 4,2 s: si sente la posizione 0 del secondo giro, e un colpo di 0,3 s prima era in fondo alla posizione 1.
    expect(motore.passoVicino(performance.now())).toEqual({ posizione: 0, passo: 1 });
    expect(motore.passoVicino(performance.now() - 300)).toEqual({ posizione: 1, passo: 15 });
    motore.ferma();
    expect(motore.istantanea()).toEqual({ inRiproduzione: false, posizione: -1, passo: -1 });
  });
});

describe('modificare la sequenza', () => {
  const applica = (brano: Brano, azioni: AzioneStoria[]) => azioni.reduce(riduciStoria, nuovaStoria(brano));

  it('accoda e toglie, e Annulla riporta un pattern tolto', () => {
    const storia = applica(AB, [{ tipo: 'sequenza/aggiungi', pattern: 'A' }, { tipo: 'sequenza/togli', posizione: 1 }]);
    expect(storia.presente.sequenza).toEqual(['A', 'A']);
    const prima = riduciStoria(storia, { tipo: 'annulla' });
    expect(prima.presente.sequenza).toEqual(['A', 'B', 'A']);
    expect(prima.presente.pattern.B).toBe(AB.pattern.B);
    expect(riduciStoria(prima, { tipo: 'ripeti' }).presente.sequenza).toEqual(['A', 'A']);
  });

  it('non resta mai vuota, non supera il massimo e ignora una posizione inesistente', () => {
    const una = conSequenza('B');
    expect(riduci(una, { tipo: 'sequenza/togli', posizione: 0 })).toBe(una);
    expect(riduci(AB, { tipo: 'sequenza/togli', posizione: 2 })).toBe(AB);
    const piena = applica(una, Array.from({ length: 40 }, () => ({ tipo: 'sequenza/aggiungi', pattern: 'A' }) as const)).presente;
    expect(piena.sequenza).toHaveLength(SEQUENZA_MAX);
  });

  it('le modifiche vanno al pattern mostrato e gli altri conservano la loro identità', () => {
    const { presente } = applica(AB, [{ tipo: 'pattern/mostra', pattern: 'B' }, { tipo: 'passo/cicla', voce: 'hat', passo: 0 }, { tipo: 'brano/svuota' }]);
    expect(presente.pattern.B.every((t) => t.passi.every((v) => v === 0))).toBe(true);
    expect(presente.pattern.A).toBe(AB.pattern.A);
    const volume = riduci(AB, { tipo: 'traccia/volume', voce: 'kick', volume: 0.2 }, 'B');
    expect(volume.pattern.B[0]!.volume).toBe(0.2);
    expect(volume.pattern.A).toBe(AB.pattern.A);
  });

  it('mostrare un pattern non è una voce da annullare e chiude il gesto in corso', () => {
    const volume = { tipo: 'traccia/volume', voce: 'kick', volume: 0.2 } as const;
    const storia = applica(AB, [volume, { tipo: 'pattern/mostra', pattern: 'B' }, volume]);
    expect(storia.passato).toHaveLength(2);
  });

  it('Annulla e Ripeti mostrano il pattern che cambia', () => {
    const storia = applica(AB, [
      { tipo: 'pattern/mostra', pattern: 'B' }, { tipo: 'traccia/muta', voce: 'hat' }, { tipo: 'pattern/mostra', pattern: 'A' }, { tipo: 'annulla' },
    ]);
    expect(storia.pattern).toBe('B');
    expect(applicaA(storia, [{ tipo: 'pattern/mostra', pattern: 'C' }, { tipo: 'ripeti' }]).pattern).toBe('B');
  });

  it('passano al pattern che cambia anche in un brano riletto, dove due pattern vuoti sono oggetti diversi', () => {
    const riletto = leggiBrano(JSON.parse(JSON.stringify(MODELLI[0].brano)))!;
    const storia = applica(riletto, [{ tipo: 'brano/carica', brano: MODELLI[1].brano }, { tipo: 'pattern/mostra', pattern: 'B' }, { tipo: 'annulla' }]);
    expect(storia.pattern).toBe('A');
  });
  const applicaA = (storia: ReturnType<typeof nuovaStoria>, azioni: AzioneStoria[]) => azioni.reduce(riduciStoria, storia);

  it('caricare un brano mostra il primo pattern della sua sequenza', () => {
    expect(nuovaStoria(conSequenza('C', 'A')).pattern).toBe('C');
    const storia = applica(AB, [{ tipo: 'pattern/mostra', pattern: 'D' }, { tipo: 'brano/carica', brano: MODELLI[1].brano }]);
    expect(storia.pattern).toBe('A');
  });

  it('un colpo registrato va nel pattern che si sente, senza cambiare quello mostrato', () => {
    const storia = applica(AB, [{ tipo: 'passo/registra', pattern: 'B', voce: 'hat', passo: 4, intensita: 1 }]);
    expect(storia.presente.pattern.B[2]!.passi[4]).toBe(1);
    expect(storia.presente.pattern.A).toBe(AB.pattern.A);
    expect(storia.pattern).toBe('A');
  });
});

describe('formati precedenti', () => {
  const { bpm, swing, pattern } = MODELLI[1].brano;

  it('un brano salvato prima dei pattern si apre come sequenza di un solo pattern', () => {
    expect(leggiBrano(JSON.parse(JSON.stringify({ bpm, swing, tracce: pattern.A })))).toEqual(MODELLI[1].brano);
    expect(MODELLI[1].brano.sequenza).toEqual(['A']);
  });

  it.each([
    ['vuota', []],
    ['con un nome ignoto', ['A', 'E']],
    ['troppo lunga', Array(SEQUENZA_MAX + 1).fill('A')],
    ['che non è un elenco', 'AB'],
  ])('rifiuta una sequenza %s', (_, sequenza) => expect(leggiBrano({ ...AB, sequenza })).toBeNull());

  it('rifiuta un brano a cui manca un pattern', () =>
    expect(leggiBrano({ ...AB, pattern: { A: AB.pattern.A, B: AB.pattern.B, C: AB.pattern.C } })).toBeNull());

  /* Codici copiati dalla versione che conosceva un solo pattern: se cambiano, gli indirizzi in giro si rompono. */
  it.each([
    ['AXgAWkYtPEYjAAICAgIAAAAAEBAQEAABAAEAAAAAAAAAAA', MODELLI[0].brano],
    ['AVghWkYtPEYjAAJAEAAAAgACERERUQAAAAAAAAAAAAAAAA', MODELLI[1].brano],
    ['AWgAWkYtPEYjAAIQAhAAAAAAEREREQAAAAAAABABgiAgAg', MODELLI[2].brano],
  ])('l\'indirizzo vecchio %s si legge ancora', (codice, brano) => {
    expect(decodifica(codice)).toEqual({ brano });
    expect(codifica(brano)).toBe(codice);
  });

  it('anche la versione 2 è fissata da un codice, con i pattern e la sequenza non simmetrici', () => {
    const quattro: Brano = {
      bpm, swing, sequenza: ['A', 'B', 'D', 'C'],
      pattern: { A: pattern.A, B: MODELLI[0].brano.pattern.A, C: MODELLI[2].brano.pattern.A, D: pattern.D },
    };
    const codice = 'AlghWkYtPEYjAAJAEAAAAgACERERUQAAAAAAAAAAAAAAAFpGLTxGIwACAgICAAAAABAQEBAAAQABAAAAAAAAAABaRi08RiMAAhACEAAAAAARERERAAAAAAAAEAGCICACWkYtPEYjAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAS0AAAA';
    expect(codifica(quattro)).toBe(codice);
    expect(decodifica(codice)).toEqual({ brano: quattro });
  });
});
