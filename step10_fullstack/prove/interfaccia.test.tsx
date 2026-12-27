// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Profiler, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MotoreAudio } from '../src/audio/motore.ts';
import { creaBozza } from '../src/dominio/archivio.ts';
import { BRANO_INIZIALE } from '../src/dominio/brano.ts';
import { creaClienteQuery } from '../src/rete/ganci.ts';
import { Pagina } from '../src/ui/Pagina.tsx';
import { Griglia } from '../src/ui/Griglia.tsx';

/* Un motore finto con lo stesso contratto: lo stato si cambia a comando, senza audio né tempo. */
function motoreFinto() {
  let stato = { inRiproduzione: false, passo: -1 };
  const ascoltatori = new Set<() => void>();
  const vai = (nuovo: typeof stato) => {
    stato = nuovo;
    ascoltatori.forEach((a) => a());
  };
  const finto = {
    iscrivi: (a: () => void) => { ascoltatori.add(a); return () => ascoltatori.delete(a); },
    istantanea: () => stato,
    analizzatore: null,
    aggiorna: vi.fn(),
    prova: vi.fn(async () => {}),
    avvia: vi.fn(async () => vai({ inRiproduzione: true, passo: 0 })),
    ferma: vi.fn(() => vai({ inRiproduzione: false, passo: -1 })),
  };
  return { motore: finto as unknown as MotoreAudio, finto, vai, ascoltatori };
}

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.stubGlobal('fetch', () => new Promise(() => {}));
  // jsdom non impagina, quindi non ha scrollIntoView.
  Element.prototype.scrollIntoView = vi.fn();
  // jsdom non disegna: l'oscilloscopio deve reggere un contesto assente.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

/* La libreria qui non interessa: una rete che non risponde mai lascia l'elenco in caricamento. */
const albero = (motore: MotoreAudio, brano = BRANO_INIZIALE) => (
  <QueryClientProvider client={creaClienteQuery()}>
    <Pagina motore={motore} bozza={creaBozza(brano)} />
  </QueryClientProvider>
);

const monta = () => {
  const m = motoreFinto();
  const vista = render(<StrictMode>{albero(m.motore)}</StrictMode>);
  return { ...m, ...vista };
};

describe('Editor della bozza', () => {
  it('al primo caricamento non sposta il focus', () => {
    monta();
    expect(document.activeElement).toBe(document.body);
  });

  it('un clic cambia il passo, lo annuncia nel nome e lo suona una volta sola anche in StrictMode', () => {
    const { finto } = monta();
    fireEvent.click(screen.getByRole('button', { name: 'Snare, passo 3, spento' }));
    expect(screen.getByRole('button', { name: 'Snare, passo 3, acceso' })).toBeTruthy();
    expect(finto.prova).toHaveBeenCalledTimes(1);
  });

  it('avvia e ferma il motore e ne segue lo stato', async () => {
    const { finto } = monta();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Avvia' })));
    fireEvent.click(screen.getByRole('button', { name: 'Ferma' }));
    expect(finto.avvia).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Avvia' })).toBeTruthy();
  });

  it('se l\'audio non parte lo dice', async () => {
    const { finto } = monta();
    finto.avvia.mockRejectedValueOnce(new Error('vietato'));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Avvia' })));
    expect(screen.getByRole('alert').textContent).toContain('audio');
  });

  it('l\'avviso sparisce al primo ascolto riuscito', async () => {
    const { finto } = monta();
    finto.prova.mockRejectedValueOnce(new Error('vietato'));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Snare, passo 3, spento' })));
    expect(screen.getByRole('alert')).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Snare, passo 4, spento' })));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('la griglia ha una sola fermata di Tab e si percorre con le frecce', () => {
    monta();
    const celle = () => screen.getAllByRole('button', { name: /, passo \d+,/ });
    expect(celle()).toHaveLength(96);
    expect(celle().filter((c) => c.tabIndex === 0)).toHaveLength(1);
    act(() => celle()[0]!.focus());
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Snare, passo 2,/);
    expect(celle().filter((c) => c.tabIndex === 0)).toEqual([document.activeElement]);
  });

  it('le frecce con Alt o Ctrl restano al browser e quelle sul volume restano al volume', () => {
    monta();
    const cella = screen.getAllByRole('button', { name: /, passo \d+,/ })[0]!;
    act(() => cella.focus());
    // fireEvent restituisce false quando il gestore ha chiamato preventDefault.
    expect(fireEvent.keyDown(cella, { key: 'ArrowRight' })).toBe(false);
    expect(fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft', altKey: true })).toBe(true);
    expect(fireEvent.keyDown(document.activeElement!, { key: 'Home', ctrlKey: true })).toBe(true);
    expect(fireEvent.keyDown(screen.getByLabelText('Volume Kick'), { key: 'ArrowRight' })).toBe(true);
  });

  it('finite le voci, Annulla e Ripeti si dichiarano disabilitati ma tengono il focus', () => {
    monta();
    fireEvent.click(screen.getByRole('button', { name: 'Snare, passo 3, spento' }));
    for (const name of ['Annulla', 'Ripeti']) {
      const pulsante = screen.getByRole('button', { name });
      act(() => pulsante.focus());
      expect(pulsante.getAttribute('aria-disabled')).toBe('false');
      fireEvent.click(pulsante);
      expect(document.activeElement).toBe(pulsante);
      expect(pulsante.getAttribute('aria-disabled')).toBe('true');
      // jsdom lascia il focus anche a un pulsante con disabled, il browser no: qui si esclude quell'attributo.
      expect(pulsante.matches(':disabled')).toBe(false);
    }
  });

  it('ogni modifica arriva al motore e all\'archivio', () => {
    const { finto } = monta();
    fireEvent.click(screen.getByRole('button', { name: 'Snare, passo 3, spento' }));
    const salvato = creaBozza(BRANO_INIZIALE).leggi();
    expect(salvato?.tracce[1]!.passi[2]).toBe(1);
    expect(finto.aggiorna).toHaveBeenLastCalledWith(salvato);
  });

  it('smontando si disiscrive e ferma il motore', () => {
    const { unmount, ascoltatori, finto } = monta();
    // StrictMode l'ha già chiamata al montaggio: senza azzerare, la prova passerebbe comunque.
    finto.ferma.mockClear();
    unmount();
    expect(ascoltatori.size).toBe(0);
    expect(finto.ferma).toHaveBeenCalled();
  });
});

describe('avanzamento del passo', () => {
  it('muove la testina senza modificare i 96 bottoni', async () => {
    const { motore, vai } = motoreFinto();
    const durate: number[] = [];
    const nessuna = () => {};
    const { container } = render(
      <Profiler id="griglia" onRender={(_id, fase) => { if (fase === 'update') durate.push(1); }}>
        <Griglia tracce={BRANO_INIZIALE.tracce} motore={motore} invia={nessuna} onAscolta={nessuna} />
      </Profiler>,
    );
    const mutazioni: MutationRecord[] = [];
    const osservatore = new MutationObserver((m) => mutazioni.push(...m));
    act(() => vai({ inRiproduzione: true, passo: 0 }));
    osservatore.observe(container, { subtree: true, attributes: true, childList: true });
    act(() => vai({ inRiproduzione: true, passo: 1 }));
    mutazioni.push(...osservatore.takeRecords());
    osservatore.disconnect();
    expect(durate).toHaveLength(2);
    expect(mutazioni.length).toBeGreaterThan(0);
    expect(mutazioni.every((m) => m.target === screen.getByTestId('testina'))).toBe(true);
  });

  it('non ridisegna la griglia, e una traccia cambiata ridisegna la sua sola riga', () => {
    const { motore, vai } = motoreFinto();
    // Ogni disegno di Griglia chiama tracce.map, ogni disegno di una riga chiama passi.map.
    const tracce = BRANO_INIZIALE.tracce.map((t) => ({ ...t, passi: [...t.passi] }));
    render(albero(motore, { ...BRANO_INIZIALE, tracce }));
    const griglia = vi.spyOn(tracce, 'map');
    const righe = tracce.map((t) => vi.spyOn(t.passi, 'map'));
    griglia.mockClear();

    act(() => vai({ inRiproduzione: false, passo: 0 }));
    expect(screen.getByTestId('testina')).toBeTruthy();
    expect(griglia).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Silenzia Kick' }));
    expect(righe.map((s) => s.mock.calls.length > 0)).toEqual([true, false, false, false, false, false]);
  });
});
