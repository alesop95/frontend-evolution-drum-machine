// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { monta, premi } from './finto.tsx';

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const tasto = (key: string, altro: KeyboardEventInit = {}, su: Element = document.body) => fireEvent.keyDown(su, { key, ...altro });

describe('tastiera', () => {
  it('un tasto suona la sua voce una volta sola, anche in StrictMode, e senza registrare non scrive', () => {
    const { motore } = monta();
    tasto('s');
    expect(motore.prova.mock.calls).toEqual([['snare', 0.7 * 0.65]]);
    expect(motore.passoVicino).not.toHaveBeenCalled();
    expect(premi('Annulla').getAttribute('aria-disabled')).toBe('true');
  });

  it('tenere premuto non produce una raffica', () => {
    const { motore } = monta();
    tasto('a');
    for (let i = 0; i < 20; i++) tasto('a', { repeat: true });
    expect(motore.prova).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Ctrl', { ctrlKey: true }], ['Alt', { altKey: true }], ['Meta', { metaKey: true }],
  ])('con %s resta una scorciatoia del browser', (_, modificatore) => {
    const { motore } = monta();
    expect(tasto('d', modificatore)).toBe(true);
    expect(motore.prova).not.toHaveBeenCalled();
  });

  it.each([
    '<input type="text">', '<input type="number">', '<textarea></textarea>', '<select><option>a</option></select>',
    '<div contenteditable="true"><b>a</b></div>',
  ])('non disturba chi scrive in %s', (html) => {
    const { motore } = monta();
    const campo = document.body.appendChild(document.createElement('div'));
    campo.innerHTML = html;
    tasto('a', {}, campo.querySelector('b') ?? campo.firstElementChild!);
    campo.remove();
    expect(motore.prova).not.toHaveBeenCalled();
  });

  it('suona anche col focus su un passo o su un cursore, senza spostarlo', () => {
    const { motore } = monta();
    for (const su of [screen.getByRole('button', { name: 'Kick, passo 1, accentato' }), screen.getByLabelText('Tempo')]) {
      su.focus();
      tasto('a', {}, su);
      expect(document.activeElement).toBe(su);
    }
    expect(motore.prova).toHaveBeenCalledTimes(2);
  });

  it('si può spegnere, e dopo lo smontaggio non ascolta più', () => {
    const { motore, unmount } = monta();
    const bottone = premi('Suona con i tasti');
    expect(bottone.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(bottone);
    tasto('a');
    fireEvent.click(bottone);
    unmount();
    tasto('a');
    expect(motore.prova).not.toHaveBeenCalled();
  });
});

describe('registrazione', () => {
  it('mentre suona lo dice', () => {
    const { vai } = monta();
    fireEvent.click(premi('Registra'));
    act(() => vai({ inRiproduzione: true, posizione: 0, passo: 0 }));
    expect(screen.getByText('Registrazione in corso.')).toBeTruthy();
  });

  it('scrive nel passo che il motore indica per l\'istante dell\'evento', () => {
    const { motore } = monta();
    motore.passoVicino.mockReturnValue({ posizione: 0, passo: 2 });
    fireEvent.click(premi('Registra'));
    expect(premi('Registra').getAttribute('aria-pressed')).toBe('true');
    const evento = new KeyboardEvent('keydown', { key: 's', bubbles: true });
    act(() => { document.body.dispatchEvent(evento); });
    expect(motore.passoVicino).toHaveBeenCalledExactlyOnceWith(evento.timeStamp);
    expect(premi('Snare, passo 3, acceso')).toBeTruthy();
    fireEvent.click(premi('Annulla'));
    expect(premi('Snare, passo 3, spento')).toBeTruthy();
  });

  it('da fermo suona senza scrivere e dice di premere Avvia', () => {
    const { motore } = monta();
    fireEvent.click(premi('Registra'));
    tasto('s');
    expect(motore.prova).toHaveBeenCalledTimes(1);
    expect(premi('Annulla').getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText(/premi Avvia/)).toBeTruthy();
  });
});

/* Un accesso MIDI finto: come in Chromium, assegnare onmidimessage apre la porta e genera uno statechange. */
function midiFinto(nomi: string[]) {
  const porteNote = new Map<string, MIDIInput>();
  const accesso = {
    // Come in Chromium, una porta staccata esce dalla mappa ma conserva il suo gestore, e torna da sola.
    get inputs() { return new Map([...porteNote].filter(([, porta]) => porta.state === 'connected')); },
    onstatechange: null as (() => void) | null,
  };
  let aperture = 0;
  const collega = (name: string) => {
    let gestore: unknown = null;
    const porta = {
      name, state: 'connected', close: vi.fn(async () => {}),
      get onmidimessage() { return gestore; },
      set onmidimessage(nuovo: unknown) {
        gestore = nuovo;
        if (!nuovo) return;
        if (++aperture > 50) throw new Error('apertura a catena');
        accesso.onstatechange?.();
      },
    };
    porteNote.set(name, porta as unknown as MIDIInput);
    return porta;
  };
  const porte = nomi.map(collega);
  const manda = (porta: (typeof porte)[number], byte: number[], timeStamp = 1) =>
    act(() => { (porta.onmidimessage as ((e: object) => void) | null)?.({ data: new Uint8Array(byte), timeStamp }); });
  const richiesta = vi.fn(async () => accesso as unknown as MIDIAccess);
  return { accesso, porte, collega, manda, richiesta };
}
const conMidi = (requestMIDIAccess?: () => Promise<MIDIAccess>) =>
  vi.stubGlobal('navigator', requestMIDIAccess ? { requestMIDIAccess } : {});
const clic = (nome: string) => act(async () => { fireEvent.click(premi(nome)); });

describe('MIDI', () => {
  it('chiede il permesso solo quando si preme il bottone', async () => {
    const { richiesta } = midiFinto([]);
    conMidi(richiesta);
    monta();
    expect(richiesta).not.toHaveBeenCalled();
    await clic('Collega MIDI');
    expect(richiesta).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/nessun dispositivo/i)).toBeTruthy();
  });

  it('una nota suona e si registra una volta sola; velocità 0 e note ignote no', async () => {
    const { richiesta, porte, manda } = midiFinto(['Pad']);
    conMidi(richiesta);
    const { motore } = monta();
    motore.passoVicino.mockReturnValue({ posizione: 0, passo: 5 });
    fireEvent.click(premi('Registra'));
    await clic('Collega MIDI');
    expect(screen.getByText(/Pad/)).toBeTruthy();
    manda(porte[0]!, [0x99, 38, 120], 1234);
    manda(porte[0]!, [0x99, 38, 0]);
    manda(porte[0]!, [0x99, 1, 90]);
    expect(motore.prova.mock.calls).toEqual([['snare', 0.7]]);
    expect(motore.passoVicino).toHaveBeenCalledExactlyOnceWith(1234);
    expect(premi('Snare, passo 6, accentato')).toBeTruthy();
  });

  it('segue i dispositivi collegati e scollegati dopo', async () => {
    const { richiesta, accesso, collega, manda } = midiFinto(['Pad']);
    conMidi(richiesta);
    const { motore } = monta();
    await clic('Collega MIDI');
    const nuovo = collega('Tastierino');
    act(() => accesso.onstatechange?.());
    expect(screen.getByText(/Pad, Tastierino/)).toBeTruthy();
    manda(nuovo, [0x90, 36, 90]);
    expect(motore.prova).toHaveBeenCalledTimes(1);
    nuovo.state = 'disconnected';
    act(() => accesso.onstatechange?.());
    expect(screen.queryByText(/Tastierino/)).toBeNull();
  });

  it.each([
    ['Scollega MIDI', async () => { await clic('Scollega MIDI'); }],
    ['lo smontaggio', async () => { cleanup(); }],
  ])('dopo %s chiude le porte e non riceve più', async (_, azione) => {
    const { richiesta, porte, accesso, manda } = midiFinto(['Pad']);
    conMidi(richiesta);
    const { motore } = monta();
    await clic('Collega MIDI');
    await azione();
    manda(porte[0]!, [0x90, 36, 90]);
    expect(motore.prova).not.toHaveBeenCalled();
    expect(accesso.onstatechange).toBeNull();
    expect(porte[0]!.close).toHaveBeenCalled();
  });

  it('una porta staccata prima di Scollega non torna a suonare quando la si riattacca', async () => {
    const { richiesta, porte, accesso, manda } = midiFinto(['Pad']);
    conMidi(richiesta);
    const { motore } = monta();
    await clic('Collega MIDI');
    const [pad] = porte;
    pad!.state = 'disconnected';
    act(() => accesso.onstatechange?.());
    await clic('Scollega MIDI');
    pad!.state = 'connected';
    manda(pad!, [0x90, 36, 90]);
    expect(motore.prova).not.toHaveBeenCalled();
    expect(pad!.close).toHaveBeenCalledTimes(1);
  });

  it('dopo Scollega lo dice e si può ricollegare; durante la richiesta il bottone è inerte', async () => {
    const { richiesta, accesso } = midiFinto(['Pad']);
    let concedi!: (a: MIDIAccess) => void;
    richiesta.mockImplementationOnce(() => new Promise((r) => { concedi = r; }));
    conMidi(richiesta);
    monta();
    await clic('Collega MIDI');
    fireEvent.click(screen.getByRole('button', { name: /MIDI/ }));
    expect(richiesta).toHaveBeenCalledTimes(1);
    await act(async () => concedi(accesso as unknown as MIDIAccess));
    expect(screen.getByText(/Pad/)).toBeTruthy();
    await clic('Scollega MIDI');
    expect(screen.queryByText(/Pad/)).toBeNull();
    expect(premi('Collega MIDI')).toBeTruthy();
  });

  it('un permesso concesso dopo lo smontaggio non lascia porte aperte', async () => {
    const { porte, accesso } = midiFinto(['Pad']);
    let concedi!: (a: MIDIAccess) => void;
    conMidi(() => new Promise((r) => { concedi = r; }));
    monta();
    await clic('Collega MIDI');
    cleanup();
    await act(async () => concedi(accesso as unknown as MIDIAccess));
    expect(porte[0]!.onmidimessage).toBeNull();
  });

  it.each([
    ['negato', new DOMException('no', 'NotAllowedError'), /permesso/i],
    ['fallito', new DOMException('no', 'InvalidStateError'), /non è riuscito/],
  ])('se l\'accesso è %s lo dice e il resto funziona', async (_, errore, testo) => {
    conMidi(async () => { throw errore; });
    const { motore } = monta();
    await clic('Collega MIDI');
    expect(screen.getByText(testo)).toBeTruthy();
    tasto('a');
    expect(motore.prova).toHaveBeenCalledTimes(1);
  });

  it('se il browser non lo offre lo dice subito e i tasti suonano', () => {
    conMidi();
    const { motore } = monta();
    expect(premi('Collega MIDI').getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText(/non offre il MIDI/)).toBeTruthy();
    fireEvent.click(premi('Collega MIDI'));
    tasto('a');
    expect(motore.prova).toHaveBeenCalledTimes(1);
  });
});
