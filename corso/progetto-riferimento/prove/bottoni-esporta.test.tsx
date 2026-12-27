// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { esportaWav } from '../src/audio/esporta.ts';
import { monta, premi } from './finto.tsx';

vi.mock('../src/audio/esporta.ts', () => ({ esportaWav: vi.fn() }));

beforeEach(() => {
  localStorage.clear();
  vi.mocked(esportaWav).mockReset();
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:prova', revokeObjectURL: () => {} }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('i bottoni di esportazione', () => {
  it.each([['Esporta WAV da ripetere', 'ciclo'], ['Esporta WAV con la coda', 'coda']])('%s chiede la forma %s e tiene il focus', async (nome, forma) => {
    const nomi: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { nomi.push(this.download); });
    let consegna!: (file: Blob) => void;
    vi.mocked(esportaWav).mockReturnValue(new Promise((r) => { consegna = r; }));
    monta();
    const bottone = premi(nome);
    act(() => bottone.focus());
    fireEvent.click(bottone);
    expect(bottone.getAttribute('aria-disabled')).toBe('true');
    // Con disabled un browser toglierebbe il focus; jsdom lo lascia, quindi si guarda la proprietà.
    expect(bottone.disabled).toBe(false);
    fireEvent.click(bottone);
    expect(esportaWav).toHaveBeenCalledExactlyOnceWith(expect.anything(), forma);
    await act(async () => consegna(new Blob()));
    expect(nomi).toEqual([`ritmo-120bpm-${forma}.wav`]);
    expect(bottone.getAttribute('aria-disabled')).toBe('false');
    expect(document.activeElement).toBe(bottone);
  });

  it('se la resa fallisce lo dice e si può riprovare', async () => {
    vi.mocked(esportaWav).mockRejectedValue(new Error('memoria'));
    monta();
    await act(async () => { fireEvent.click(premi('Esporta WAV da ripetere')); });
    expect(screen.getByRole('alert').textContent).toContain('non è riuscito');
    expect(premi('Esporta WAV da ripetere').getAttribute('aria-disabled')).toBe('false');
  });
});
