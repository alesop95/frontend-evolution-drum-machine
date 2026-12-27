// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { StrictMode, useLayoutEffect, type ReactNode } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { caricaBrano, salvaBrano } from '../src/dominio/archivio.ts';
import { MODELLI } from '../src/dominio/brano.ts';
import { Macchina } from '../src/ui/Macchina.tsx';

const [quattro, boom, clave] = MODELLI.map((m) => m.brano) as [
  (typeof MODELLI)[0]['brano'], (typeof MODELLI)[1]['brano'], (typeof MODELLI)[2]['brano'],
];
const avvisi = vi.fn();
let radice: Root | null = null;

beforeEach(() => {
  localStorage.clear();
  avvisi.mockClear();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.spyOn(console, 'error').mockImplementation(avvisi);
});
afterEach(() => {
  act(() => radice?.unmount());
  radice = null;
  cleanup();
  vi.restoreAllMocks();
});

/* L'HTML nasce dove localStorage non esiste, come nella build; poi il browser lo prende in consegna. */
async function apri(nodo: ReactNode, primaDiReact = () => {}) {
  const contenitore = document.body.appendChild(document.createElement('div'));
  vi.stubGlobal('localStorage', undefined);
  contenitore.innerHTML = renderToString(nodo);
  vi.unstubAllGlobals();
  const primoTasto = contenitore.querySelector('button');
  primaDiReact();
  await act(async () => {
    radice = hydrateRoot(contenitore, nodo, { onRecoverableError: avvisi });
  });
  return { contenitore, primoTasto };
}
const pagina = (ritmo: string, brano = boom) => <StrictMode><Macchina ritmo={ritmo} brano={brano} /></StrictMode>;
const tempo = () => screen.getByLabelText<HTMLInputElement>('Tempo').value;
const premi = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('apertura di una pagina', () => {
  it('con un brano salvato diverso non ci sono discordanze, e il brano arriva dopo', async () => {
    salvaBrano('boom-bap', clave);
    const { contenitore, primoTasto } = await apri(pagina('boom-bap'));
    expect(avvisi).not.toHaveBeenCalled();
    expect(tempo()).toBe('104');
    // Stesso nodo: l'albero del server è stato adottato, non ricreato.
    expect(contenitore.querySelector('button')).toBe(primoTasto);
  });

  it('aprire non scrive niente, né senza brano salvato né con uno illeggibile', async () => {
    const scrivi = vi.spyOn(Storage.prototype, 'setItem');
    await apri(pagina('boom-bap'));
    expect(localStorage).toHaveLength(0);
    act(() => radice?.unmount());

    salvaBrano('boom-bap', clave);
    const [chiave] = Object.keys(localStorage);
    localStorage.setItem(chiave!, '{"bpm":104,"di":"una versione futura"}');
    scrivi.mockClear();
    await apri(pagina('boom-bap'));
    expect(tempo()).toBe('88');
    expect(scrivi).not.toHaveBeenCalled();
  });

  it('un cursore mosso prima dell\'hydration torna al valore del brano', async () => {
    const cursore = (nome: string) => screen.getByLabelText<HTMLInputElement>(nome);
    await apri(pagina('boom-bap'), () => {
      cursore('Tempo').value = '150';
      cursore('Volume Kick').value = '0.11';
    });
    expect(tempo()).toBe('88');
    expect(Number(cursore('Volume Kick').value)).toBe(boom.tracce[0]?.volume);
    expect(localStorage).toHaveLength(0);
  });

  it('il primo tocco dopo l\'hydration vale sul brano salvato e non si perde', async () => {
    salvaBrano('boom-bap', clave);
    // Gli effetti di layout di un genitore girano dopo quelli dei figli e prima di ogni useEffect.
    function Impaziente() {
      useLayoutEffect(() => { premi('Silenzia Kick'); }, []);
      return <Macchina ritmo="boom-bap" brano={boom} />;
    }
    await apri(<Impaziente />);
    expect(tempo()).toBe('104');
    expect(caricaBrano('boom-bap')?.tracce[0]?.muta).toBe(true);
  });

  it.each([['pieno', false], ['vietato', true]])('con l\'archivio %s le modifiche restano cambiando pagina', async (_, ancheLettura) => {
    const no = () => { throw new DOMException('no', 'QuotaExceededError'); };
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(no);
    if (ancheLettura) vi.spyOn(Storage.prototype, 'getItem').mockImplementation(no);
    await apri(pagina('boom-bap'));
    premi('Silenzia Kick');
    act(() => radice?.unmount());
    await apri(pagina('boom-bap'));
    expect(screen.getByRole('button', { name: 'Silenzia Kick' }).getAttribute('aria-pressed')).toBe('true');

    // Tornato scrivibile, l'archivio è di nuovo la sola copia.
    vi.restoreAllMocks();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    premi('Silenzia Kick');
    localStorage.clear();
    expect(caricaBrano('boom-bap')).toBeNull();
  });

  it('Annulla non può togliere il brano appena riaperto', async () => {
    salvaBrano('boom-bap', clave);
    await apri(pagina('boom-bap'));
    expect(screen.getByRole('button', { name: 'Annulla' }).getAttribute('aria-disabled')).toBe('true');
    premi('Annulla');
    expect(tempo()).toBe('104');
    premi('Svuota tutto');
    premi('Annulla');
    expect(caricaBrano('boom-bap')).toEqual(clave);
  });

  it('una modifica si salva sotto il suo ritmo, e così il ritorno al punto di partenza', async () => {
    salvaBrano('quattro-quarti', clave);
    await apri(pagina('boom-bap'));
    premi('Silenzia Kick');
    expect(caricaBrano('boom-bap')?.tracce[0]?.muta).toBe(true);
    premi('Annulla');
    expect(caricaBrano('boom-bap')).toEqual(boom);
    expect(caricaBrano('quattro-quarti')).toEqual(clave);
  });

  it('due pagine in sequenza: la seconda mostra il suo ritmo e non eredita Annulla', async () => {
    await apri(pagina('boom-bap'));
    premi('Svuota tutto');
    act(() => radice?.unmount());
    await apri(pagina('quattro-quarti', quattro));
    expect(tempo()).toBe('120');
    expect(screen.getByRole('button', { name: 'Annulla' }).getAttribute('aria-disabled')).toBe('true');
    expect(caricaBrano('quattro-quarti')).toBeNull();
  });
});
