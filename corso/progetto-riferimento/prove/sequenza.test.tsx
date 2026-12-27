// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { caricaBrano, salvaBrano } from '../src/dominio/archivio.ts';
import { MODELLI } from '../src/dominio/brano.ts';
import { SEQUENZA_MAX, type Brano } from '../src/dominio/tipi.ts';
import { monta, premi } from './finto.tsx';

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const catena = () => within(screen.getByRole('list', { name: 'Sequenza dei pattern' })).getAllByRole('button');
const lettere = () => catena().map((b) => b.textContent).join(' ');
const AAB: Brano = { ...MODELLI[0].brano, sequenza: ['A', 'A', 'B'] };

describe('pattern e sequenza', () => {
  it('si compone A A B A e il motore la riceve', () => {
    const { motore } = monta();
    fireEvent.click(premi('Accoda A'));
    fireEvent.click(premi('Modifica il pattern B'));
    fireEvent.click(premi('Accoda B'));
    fireEvent.click(premi('Modifica il pattern A'));
    fireEvent.click(premi('Accoda A'));
    expect(lettere()).toBe('A A B A');
    expect(motore.aggiorna.mock.lastCall![0].sequenza).toEqual(['A', 'A', 'B', 'A']);
  });

  it('la griglia mostra il pattern scelto, lo dice, e modificarlo non tocca gli altri', () => {
    monta();
    fireEvent.click(premi('Modifica il pattern B'));
    expect(premi('Modifica il pattern B').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('group', { name: 'Passi del pattern B' })).toBeTruthy();
    expect(screen.getByText(/B non è nella sequenza/)).toBeTruthy();
    fireEvent.click(premi('Kick, passo 1, spento'));
    fireEvent.click(premi('Modifica il pattern A'));
    expect(premi('Kick, passo 1, accentato')).toBeTruthy();
    // Annulla riguarda B: la griglia torna a mostrarlo, altrimenti cambierebbe qualcosa che non si vede.
    fireEvent.click(premi('Annulla'));
    expect(premi('Modifica il pattern B').getAttribute('aria-pressed')).toBe('true');
    expect(premi('Kick, passo 1, spento')).toBeTruthy();
  });

  it('togliere l\'ultimo elemento sposta il focus sul precedente, e il solo rimasto non si toglie', () => {
    monta({ branoIniziale: AAB });
    for (const attesa of ['A A', 'A', 'A']) {
      const ultimo = catena().at(-1)!;
      ultimo.focus();
      fireEvent.click(ultimo);
      expect(lettere()).toBe(attesa);
      expect(document.activeElement).toBe(catena().at(-1));
    }
    expect(catena()[0]!.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(premi('Annulla'));
    fireEvent.click(premi('Annulla'));
    expect(lettere()).toBe('A A B');
  });

  it('toglie proprio l\'elemento premuto, e il focus resta nella stessa posizione', () => {
    monta({ branoIniziale: { ...AAB, sequenza: ['A', 'B', 'C'] } });
    const b = premi('Togli B dalla posizione 2');
    b.focus();
    fireEvent.click(b);
    expect(lettere()).toBe('A C');
    expect(document.activeElement).toBe(premi('Togli C dalla posizione 2'));
  });

  it('piena non si allunga e lo dice', () => {
    monta();
    for (let i = 0; i < SEQUENZA_MAX + 3; i++) fireEvent.click(premi('Accoda A'));
    expect(catena()).toHaveLength(SEQUENZA_MAX);
    expect(premi('Accoda A').getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText(/piena/)).toBeTruthy();
  });

  it('la testina compare solo mentre si sente il pattern mostrato, e la sequenza segna la posizione', () => {
    const { vai } = monta({ branoIniziale: AAB });
    const segnate = () => catena().map((b) => b.getAttribute('aria-current'));
    act(() => vai({ inRiproduzione: true, posizione: 1, passo: 7 }));
    expect(screen.getByTestId('testina').dataset['testina']).toBe('7');
    expect(segnate()).toEqual([null, 'true', null]);
    act(() => vai({ inRiproduzione: true, posizione: 2, passo: 0 }));
    expect(screen.queryByTestId('testina')).toBeNull();
    expect(segnate()).toEqual([null, null, 'true']);
    fireEvent.click(premi('Modifica il pattern B'));
    expect(screen.getByTestId('testina').dataset['testina']).toBe('0');
  });

  it('il colpo registrato va nel pattern che si sente e col suo volume', () => {
    const brano: Brano = { ...AAB, pattern: { ...AAB.pattern, B: AAB.pattern.B.map((t) => ({ ...t, volume: 1 })) } };
    const { motore } = monta({ branoIniziale: brano });
    motore.passoVicino.mockReturnValue({ posizione: 2, passo: 3 });
    fireEvent.click(premi('Registra'));
    fireEvent.keyDown(document.body, { key: 's' });
    expect(motore.prova).toHaveBeenCalledWith('snare', 0.65);
    expect(premi('Snare, passo 4, spento')).toBeTruthy();
    fireEvent.click(premi('Modifica il pattern B'));
    expect(premi('Snare, passo 4, acceso')).toBeTruthy();
  });

  it('senza registrare un tasto suona col volume del pattern mostrato', () => {
    const brano: Brano = { ...AAB, pattern: { ...AAB.pattern, B: AAB.pattern.B.map((t) => ({ ...t, volume: 1 })) } };
    const { motore } = monta({ branoIniziale: brano });
    fireEvent.click(premi('Modifica il pattern B'));
    fireEvent.keyDown(document.body, { key: 's' });
    expect(motore.prova).toHaveBeenCalledExactlyOnceWith('snare', 0.65);
  });
});

describe('archivio', () => {
  const V1 = 'drum-machine/brano/v1';
  const { bpm, swing, pattern, sequenza } = MODELLI[1].brano;
  const vecchio = JSON.stringify({ bpm, swing, tracce: pattern.A });

  it('apre il brano salvato nel formato precedente e non lo riscrive', () => {
    localStorage.setItem(V1, vecchio);
    expect(caricaBrano()).toEqual({ bpm, swing, pattern, sequenza: ['A'] });
    salvaBrano({ ...AAB });
    expect(caricaBrano()).toEqual(AAB);
    expect(JSON.parse(localStorage.getItem('drum-machine/brano/v2')!)).toEqual(AAB);
    expect(localStorage.getItem(V1)).toBe(vecchio);
    expect(sequenza).toEqual(['A']);
  });

  it('se il brano nuovo è illeggibile ripiega su quello vecchio', () => {
    localStorage.setItem(V1, vecchio);
    localStorage.setItem('drum-machine/brano/v2', '{"bpm":1');
    expect(caricaBrano()?.bpm).toBe(bpm);
  });
});
