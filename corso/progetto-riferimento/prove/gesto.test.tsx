// @vitest-environment jsdom
import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cursore, monta, premi } from './finto.tsx';

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function muovi(input: HTMLInputElement, valori: number[]) {
  for (const value of valori) fireEvent.change(input, { target: { value } });
}
function trascina(input: HTMLInputElement, valori: number[]) {
  muovi(input, valori);
  fireEvent.pointerUp(input);
}

describe('chiudere il gesto', () => {
  it.each([
    { nome: 'Tempo', primo: [125, 130], secondo: [140, 150], partenza: '120' },
    { nome: 'Swing', primo: [0.1, 0.2], secondo: [0.3, 0.4], partenza: '0' },
    { nome: 'Volume Kick', primo: [0.8, 0.5], secondo: [0.4, 0.3], partenza: '0.9' },
    { nome: 'Volume Snare', primo: [0.6, 0.5], secondo: [0.4, 0.3], partenza: '0.7' },
  ])('$nome: due trascinamenti sono due voci da annullare', ({ nome, primo, secondo, partenza }) => {
    monta();
    const input = cursore(nome);
    trascina(input, primo);
    trascina(input, secondo);
    fireEvent.click(premi('Annulla'));
    expect(input.value).toBe(String(primo[1]));
    fireEvent.click(premi('Annulla'));
    expect(input.value).toBe(partenza);
    expect(premi('Annulla').getAttribute('aria-disabled')).toBe('true');
  });

  it.each(['Tempo', 'Volume Kick'])('%s: da tastiera il gesto si chiude quando il cursore perde il focus', (nome) => {
    monta();
    const input = cursore(nome);
    const [a, b, c] = nome === 'Tempo' ? [121, 122, 123] : [0.8, 0.7, 0.6];
    muovi(input, [a!, b!]);
    fireEvent.blur(input);
    muovi(input, [c!]);
    fireEvent.click(premi('Annulla'));
    expect(input.value).toBe(String(b));
  });

  it('il cursore lasciato non spezza il gesto di quello appena preso', () => {
    monta();
    trascina(cursore('Tempo'), [130]);
    // Ordine misurato in Chromium: premendo sul volume il valore cambia prima che il Tempo perda il focus.
    muovi(cursore('Volume Kick'), [0.5]);
    fireEvent.blur(cursore('Tempo'));
    trascina(cursore('Volume Kick'), [0.6, 0.7]);
    fireEvent.click(premi('Annulla'));
    expect(cursore('Volume Kick').value).toBe('0.9');
  });

  it('chiudere il gesto non cancella ciò che si può ripetere', () => {
    monta();
    trascina(cursore('Tempo'), [130]);
    fireEvent.click(premi('Annulla'));
    fireEvent.pointerUp(cursore('Tempo'));
    fireEvent.click(premi('Ripeti'));
    expect(cursore('Tempo').value).toBe('130');
  });
});

describe('Annulla e Ripeti', () => {
  it('esaurite le voci restano a fuoco: si annunciano non disponibili e non fanno nulla', () => {
    monta();
    trascina(cursore('Tempo'), [130]);
    for (const [nome, atteso] of [['Annulla', '120'], ['Ripeti', '130']] as const) {
      const bottone = premi(nome);
      expect(bottone.getAttribute('aria-disabled')).toBe('false');
      bottone.focus();
      fireEvent.click(bottone);
      // Un bottone con `disabled` in un browser perde il focus; jsdom glielo lascia, quindi si guarda la proprietà.
      expect(bottone.disabled).toBe(false);
      expect(document.activeElement).toBe(bottone);
      expect(bottone.getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(bottone);
      expect(cursore('Tempo').value).toBe(atteso);
    }
  });
});
