// @vitest-environment jsdom
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ArchivioRitmi } from '../server/archivio.ts';
import { creaServer } from '../server/server.ts';
import { MotoreAudio } from '../src/audio/motore.ts';
import { creaBozza } from '../src/dominio/archivio.ts';
import { BRANO_INIZIALE, MODELLI } from '../src/dominio/brano.ts';
import { ErroreApi } from '../src/rete/api.ts';
import { creaClienteQuery } from '../src/rete/ganci.ts';
import { naviga } from '../src/rotte/navigazione.tsx';
import { analizza, versoRitmo } from '../src/rotte/rotte.ts';
import { Pagina } from '../src/ui/Pagina.tsx';

/*
 * Client vero contro server vero, con il database in memoria. Un fetch finto proverebbe soltanto che
 * il client va d'accordo con l'idea che chi ha scritto la prova ha del server.
 */
const reteVera = globalThis.fetch;
let archivio: ArchivioRitmi;
let server: Server;
let intercetta: (url: string, opzioni?: RequestInit) => Promise<void>;

beforeEach(async () => {
  archivio = new ArchivioRitmi(':memory:');
  server = creaServer(archivio, 'inesistente', ['127.0.0.1'], () => {});
  await new Promise<void>((pronto) => server.listen(0, '127.0.0.1', pronto));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  intercetta = async () => {};
  vi.stubGlobal('fetch', async (url: string, opzioni: RequestInit = {}) => {
    await intercetta(url, opzioni);
    // Il segnale di jsdom non è quello di Node: qui si toglie, l'annullamento lo prova il laboratorio 19.
    const { signal: _segnale, ...resto } = opzioni;
    return reteVera(base + url, resto);
  });
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  server.close();
  server.closeAllConnections();
});

const monta = () => render(
  <StrictMode>
    <QueryClientProvider client={creaClienteQuery()}>
      <Pagina motore={new MotoreAudio(BRANO_INIZIALE)} bozza={creaBozza(BRANO_INIZIALE)} />
    </QueryClientProvider>
  </StrictMode>,
);
const altro = MODELLI[1].brano;
const salva = (nome: string) => {
  fireEvent.change(screen.getByLabelText('Nome del ritmo'), { target: { value: nome } });
  fireEvent.click(screen.getByRole('button', { name: /^Salva/ }));
};

describe('rotte', () => {
  it('analizza e versoRitmo sono inverse', () => {
    const id = crypto.randomUUID();
    expect(analizza(versoRitmo(id))).toEqual({ nome: 'ritmo', id });
    expect(analizza('/')).toEqual({ nome: 'bozza' });
    expect(analizza('/ritmi/1')).toEqual({ nome: 'assente' });
    expect(analizza(`/ritmi/${id}/altro`)).toEqual({ nome: 'assente' });
  });
});

describe('libreria', () => {
  it('salvare la bozza la crea sul server e porta al suo indirizzo', async () => {
    monta();
    salva('Primo');
    await screen.findByRole('heading', { level: 1, name: 'Primo' });
    const [voce] = archivio.elenca();
    expect(window.location.pathname).toBe(versoRitmo(voce!.id));
    expect(document.title).toBe('Primo - Drum machine');
    expect(await screen.findByRole('link', { name: 'Primo' })).toBeTruthy();
    expect(archivio.trova(voce!.id)?.brano).toEqual(BRANO_INIZIALE);
  });

  it('un salvataggio in conflitto non sovrascrive, e si può prendere l\'altra versione', async () => {
    const ritmo = archivio.crea({ nome: 'Condiviso', brano: BRANO_INIZIALE });
    window.history.replaceState(null, '', versoRitmo(ritmo.id));
    monta();
    await screen.findByRole('heading', { level: 1, name: 'Condiviso' });
    archivio.aggiorna(ritmo.id, 1, { nome: 'Di un altro', brano: altro });

    salva('Il mio');
    await screen.findByText(/Qualcuno ha modificato/);
    expect(archivio.trova(ritmo.id)?.nome).toBe('Di un altro');

    const carica = screen.getByRole('button', { name: 'Carica l\'altra versione' });
    act(() => carica.focus());
    fireEvent.click(carica);
    await waitFor(() => expect(screen.getByText('88 bpm', { selector: 'output' })).toBeTruthy());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Nome del ritmo')));
    salva('Unito');
    await waitFor(() => expect(archivio.trova(ritmo.id)).toMatchObject({ nome: 'Unito', versione: 3, brano: altro }));
  });

  it('caricando l\'altra versione il nome non toccato segue il server, quello scritto resta', async () => {
    const ritmo = archivio.crea({ nome: 'Condiviso', brano: BRANO_INIZIALE });
    window.history.replaceState(null, '', versoRitmo(ritmo.id));
    monta();
    await screen.findByRole('heading', { level: 1, name: 'Condiviso' });
    archivio.aggiorna(ritmo.id, 1, { nome: 'Di un altro', brano: altro });
    const nome = () => (screen.getByLabelText('Nome del ritmo') as HTMLInputElement).value;

    fireEvent.click(screen.getByRole('button', { name: /^Salva/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Carica l\'altra versione' }));
    await waitFor(() => expect(nome()).toBe('Di un altro'));

    archivio.aggiorna(ritmo.id, 2, { nome: 'Ancora un altro', brano: BRANO_INIZIALE });
    salva('Il mio');
    fireEvent.click(await screen.findByRole('button', { name: 'Carica l\'altra versione' }));
    await waitFor(() => expect(screen.getByText('120 bpm', { selector: 'output' })).toBeTruthy());
    expect(nome()).toBe('Il mio');
  });

  it('le modifiche fatte mentre si salva come nuovo non vanno perse', async () => {
    const ritmo = archivio.crea({ nome: 'Condiviso', brano: BRANO_INIZIALE });
    window.history.replaceState(null, '', versoRitmo(ritmo.id));
    monta();
    await screen.findByRole('heading', { level: 1, name: 'Condiviso' });
    archivio.elimina(ritmo.id);
    salva('Il mio');
    let sblocca: (() => void) | null = null;
    intercetta = async (_url, opzioni) => {
      if (opzioni?.method === 'POST') await new Promise<void>((r) => { sblocca = r; });
    };
    fireEvent.click(await screen.findByRole('button', { name: 'Salva come nuovo' }));
    await waitFor(() => expect(sblocca).not.toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Snare, passo 3, spento' }));
    await act(async () => {
      sblocca!();
      await new Promise((r) => setTimeout(r, 100));
    });
    expect(archivio.elenca()).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Snare, passo 3, acceso' })).toBeTruthy();

    // Il salvataggio seguente aggiorna quello appena creato e porta al suo indirizzo.
    fireEvent.click(screen.getByRole('button', { name: 'Salva modifiche' }));
    await screen.findByRole('heading', { level: 1, name: 'Il mio' });
    const [voce] = archivio.elenca();
    expect(window.location.pathname).toBe(versoRitmo(voce!.id));
    expect(archivio.trova(voce!.id)?.brano.tracce[1]?.passi[2]).not.toBe(0);
    expect(archivio.elenca()).toHaveLength(1);
  });

  it('il nome corretto mentre la bozza si salva per la prima volta non va perso', async () => {
    monta();
    let sblocca: (() => void) | null = null;
    intercetta = async (_url, opzioni) => {
      if (opzioni?.method === 'POST') await new Promise<void>((r) => { sblocca = r; });
    };
    salva('Primo');
    await waitFor(() => expect(sblocca).not.toBeNull());
    fireEvent.change(screen.getByLabelText('Nome del ritmo'), { target: { value: 'Primo corretto' } });
    await act(async () => {
      sblocca!();
      await new Promise((r) => setTimeout(r, 100));
    });
    expect(screen.getByLabelText('Nome del ritmo')).toHaveProperty('value', 'Primo corretto');
    fireEvent.click(screen.getByRole('button', { name: 'Salva modifiche' }));
    await screen.findByRole('heading', { level: 1, name: 'Primo corretto' });
    expect(archivio.elenca().map((v) => v.nome)).toEqual(['Primo corretto']);
  });

  it('un ritmo eliminato altrove si può salvare come nuovo, senza perdere le modifiche', async () => {
    const ritmo = archivio.crea({ nome: 'Condiviso', brano: BRANO_INIZIALE });
    window.history.replaceState(null, '', versoRitmo(ritmo.id));
    monta();
    await screen.findByRole('heading', { level: 1, name: 'Condiviso' });
    archivio.elimina(ritmo.id);
    fireEvent.click(screen.getByRole('button', { name: 'Snare, passo 3, spento' }));

    salva('Il mio');
    fireEvent.click(await screen.findByRole('button', { name: 'Salva come nuovo' }));
    await screen.findByRole('heading', { level: 1, name: 'Il mio' });
    const [voce] = archivio.elenca();
    expect(window.location.pathname).toBe(versoRitmo(voce!.id));
    expect(screen.getByRole('button', { name: 'Snare, passo 3, acceso' })).toBeTruthy();
  });

  it('un aggiornamento in secondo piano non fa passare per nuova una modifica nata sulla versione vecchia', async () => {
    const ritmo = archivio.crea({ nome: 'Condiviso', brano: BRANO_INIZIALE });
    window.history.replaceState(null, '', versoRitmo(ritmo.id));
    const cache = creaClienteQuery();
    render(
      <QueryClientProvider client={cache}>
        <Pagina motore={new MotoreAudio(BRANO_INIZIALE)} bozza={creaBozza(BRANO_INIZIALE)} />
      </QueryClientProvider>,
    );
    await screen.findByRole('heading', { level: 1, name: 'Condiviso' });
    archivio.aggiorna(ritmo.id, 1, { nome: 'Di un altro', brano: altro });
    await act(() => cache.refetchQueries({ queryKey: ['ritmi'] }));
    await screen.findByRole('heading', { level: 1, name: 'Di un altro' });

    salva('Il mio');
    await screen.findByText(/Qualcuno ha modificato/);
    expect(archivio.trova(ritmo.id)?.nome).toBe('Di un altro');
  });

  it('eliminare toglie subito la voce e la rimette se il server rifiuta', async () => {
    archivio.crea({ nome: 'Da tenere', brano: BRANO_INIZIALE });
    monta();
    const bottone = await screen.findByRole('button', { name: 'Elimina Da tenere' });
    let sblocca = () => {};
    intercetta = async (_url, opzioni) => {
      if (opzioni?.method !== 'DELETE') return;
      await new Promise<void>((r) => { sblocca = r; });
      throw new TypeError('rete assente');
    };
    act(() => bottone.focus());
    fireEvent.click(bottone);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Elimina Da tenere' })).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Libreria' }));
    sblocca();
    await screen.findByRole('button', { name: 'Elimina Da tenere' });
    expect(await screen.findByText(/non è stato eliminato/)).toBeTruthy();
  });

  it('una lettura dell\'elenco partita prima non rimette la voce appena tolta', async () => {
    archivio.crea({ nome: 'Da togliere', brano: BRANO_INIZIALE });
    const cache = creaClienteQuery();
    render(
      <QueryClientProvider client={cache}>
        <Pagina motore={new MotoreAudio(BRANO_INIZIALE)} bozza={creaBozza(BRANO_INIZIALE)} />
      </QueryClientProvider>,
    );
    const bottone = await screen.findByRole('button', { name: 'Elimina Da togliere' });
    let consegna = () => {};
    const finoA = new Promise<void>((r) => { consegna = r; });
    const diretta = globalThis.fetch;
    let lette = 0;
    vi.stubGlobal('fetch', async (url: string, opzioni: RequestInit = {}) => {
      if (opzioni.method === 'DELETE') return new Promise(() => {});
      const risposta = await diretta(url, opzioni);
      lette++;
      await finoA;
      return risposta;
    });
    void cache.refetchQueries({ queryKey: ['ritmi', 'elenco'] });
    await waitFor(() => expect(lette).toBe(1));
    fireEvent.click(bottone);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Elimina Da togliere' })).toBeNull());
    await act(async () => {
      consegna();
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(screen.queryByRole('button', { name: 'Elimina Da togliere' })).toBeNull();
  });

  it('due eliminazioni rifiutate rimettono entrambe le voci, anche se poi l\'elenco non si rilegge', async () => {
    archivio.crea({ nome: 'Uno', brano: BRANO_INIZIALE });
    // L'elenco è ordinato per data: due ritmi dello stesso millisecondo avrebbero un ordine casuale.
    await new Promise((r) => setTimeout(r, 5));
    archivio.crea({ nome: 'Due', brano: BRANO_INIZIALE });
    monta();
    await screen.findByRole('button', { name: 'Elimina Uno' });
    const prima = screen.getAllByRole('button', { name: /^Elimina / }).map((b) => b.getAttribute('aria-label'));
    const blocchi: (() => void)[] = [];
    intercetta = async (_url, opzioni) => {
      if (opzioni?.method === 'DELETE') await new Promise<void>((r) => blocchi.push(r));
      throw new TypeError('rete assente');
    };
    fireEvent.click(screen.getByRole('button', { name: 'Elimina Uno' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Elimina Uno' })).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Elimina Due' }));
    await waitFor(() => expect(blocchi).toHaveLength(2));
    blocchi.forEach((sblocca) => sblocca());
    await screen.findByText(/non è stato eliminato/);
    const tornate = screen.getAllByRole('button', { name: /^Elimina / }).map((b) => b.getAttribute('aria-label'));
    expect(tornate).toEqual(prima);
  });

  it('se fallisce solo la prima di due eliminazioni, lo dice e ne fa il nome', async () => {
    const uno = archivio.crea({ nome: 'Uno', brano: BRANO_INIZIALE });
    archivio.crea({ nome: 'Due', brano: BRANO_INIZIALE });
    monta();
    fireEvent.click(await screen.findByRole('button', { name: 'Elimina Uno' }));
    intercetta = async (url, opzioni) => {
      if (opzioni?.method === 'DELETE' && url.endsWith(uno.id)) throw new TypeError('rete assente');
    };
    fireEvent.click(screen.getByRole('button', { name: 'Elimina Due' }));
    expect(await screen.findByText(/«Uno» non è stato eliminato/)).toBeTruthy();
    await waitFor(() => expect(archivio.elenca().map((v) => v.nome)).toEqual(['Uno']));
    expect(screen.queryByText(/«Due» non è stato eliminato/)).toBeNull();
  });

  it('il rifiuto di un\'eliminazione si legge anche se nel frattempo si è cambiata vista', async () => {
    archivio.crea({ nome: 'Uno', brano: BRANO_INIZIALE });
    const due = archivio.crea({ nome: 'Due', brano: altro });
    monta();
    let rifiuta: (() => void) | null = null;
    intercetta = async (_url, opzioni) => {
      if (opzioni?.method !== 'DELETE') return;
      await new Promise<void>((r) => { rifiuta = r; });
      throw new TypeError('rete assente');
    };
    fireEvent.click(await screen.findByRole('button', { name: 'Elimina Uno' }));
    await waitFor(() => expect(rifiuta).not.toBeNull());
    act(() => naviga(versoRitmo(due.id)));
    await screen.findByRole('heading', { level: 1, name: 'Due' });
    rifiuta!();
    expect(await screen.findByText(/«Uno» non è stato eliminato/)).toBeTruthy();
    // Un tentativo riuscito chiude l'avviso.
    intercetta = async () => {};
    fireEvent.click(await screen.findByRole('button', { name: 'Elimina Uno' }));
    await waitFor(() => expect(archivio.elenca().map((v) => v.nome)).toEqual(['Due']));
    expect(screen.queryByText(/non è stato eliminato/)).toBeNull();
  });

  it('oltre il tetto l\'elenco dice di essere parziale', async () => {
    for (let i = 0; i < 201; i++) archivio.crea({ nome: `Ritmo ${i}`, brano: BRANO_INIZIALE });
    monta();
    expect(await screen.findByText(/i 200 ritmi più recenti/)).toBeTruthy();
  });

  it('eliminare un ritmo già eliminato altrove non è un errore', async () => {
    const { id } = archivio.crea({ nome: 'Doppione', brano: BRANO_INIZIALE });
    monta();
    const bottone = await screen.findByRole('button', { name: 'Elimina Doppione' });
    archivio.elimina(id);
    archivio.crea({ nome: 'Arrivato dopo', brano: altro });
    fireEvent.click(bottone);
    // Dopo ogni eliminazione l'elenco si rilegge: compare anche ciò che hanno aggiunto altri.
    await screen.findByRole('link', { name: 'Arrivato dopo' });
    await act(() => new Promise((r) => setTimeout(r, 100)));
    expect(screen.queryByText(/non è stato eliminato/)).toBeNull();
  });

  it('due invii nello stesso istante creano un ritmo solo', async () => {
    monta();
    fireEvent.change(screen.getByLabelText('Nome del ritmo'), { target: { value: 'Unico' } });
    const modulo = screen.getByLabelText('Nome del ritmo').closest('form')!;
    fireEvent.submit(modulo);
    fireEvent.submit(modulo);
    await screen.findByRole('heading', { level: 1, name: 'Unico' });
    await act(() => new Promise((r) => setTimeout(r, 100)));
    expect(archivio.elenca()).toHaveLength(1);
  });

  it('due salvataggi di seguito partono ciascuno dalla versione del precedente', async () => {
    const { id } = archivio.crea({ nome: 'Zero', brano: BRANO_INIZIALE });
    window.history.replaceState(null, '', versoRitmo(id));
    monta();
    await screen.findByRole('heading', { level: 1, name: 'Zero' });
    salva('Uno');
    await screen.findByText('Salvato');
    salva('Due');
    await waitFor(() => expect(archivio.trova(id)).toMatchObject({ nome: 'Due', versione: 3 }));
  });

  it('se una rilettura fallisce l\'editor aperto resta con le sue modifiche', async () => {
    const { id } = archivio.crea({ nome: 'Aperto', brano: BRANO_INIZIALE });
    window.history.replaceState(null, '', versoRitmo(id));
    const cache = creaClienteQuery();
    render(
      <QueryClientProvider client={cache}>
        <Pagina motore={new MotoreAudio(BRANO_INIZIALE)} bozza={creaBozza(BRANO_INIZIALE)} />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Snare, passo 3, spento' }));
    archivio.elimina(id);
    await act(() => cache.refetchQueries({ queryKey: ['ritmi', 'singolo'] }));
    await waitFor(() => expect(cache.getQueryState(['ritmi', 'singolo', id])?.status).toBe('error'));
    expect(screen.getByRole('button', { name: 'Snare, passo 3, acceso' })).toBeTruthy();
  });

  it('dopo un salvataggio rifiutato si può inviare di nuovo', async () => {
    monta();
    salva('   ');
    await screen.findByText(/Il nome non può essere vuoto/);
    salva('Corretto');
    await screen.findByRole('heading', { level: 1, name: 'Corretto' });
  });

  it('dice Salvato solo finché ciò che si vede è ciò che è stato salvato', async () => {
    const { id } = archivio.crea({ nome: 'Mio', brano: BRANO_INIZIALE });
    window.history.replaceState(null, '', versoRitmo(id));
    monta();
    await screen.findByRole('heading', { level: 1, name: 'Mio' });
    salva('Mio');
    await screen.findByText('Salvato');
    const nome = screen.getByLabelText('Nome del ritmo');
    fireEvent.change(nome, { target: { value: 'Mio 2' } });
    expect(screen.queryByText('Salvato')).toBeNull();
    fireEvent.change(nome, { target: { value: 'Mio' } });
    expect(screen.getByText('Salvato')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Snare, passo 3, spento' }));
    expect(screen.queryByText('Salvato')).toBeNull();
  });

  it('una rilettura partita prima del salvataggio non rimette in cache la versione vecchia', async () => {
    const ritmo = archivio.crea({ nome: 'Vecchio', brano: BRANO_INIZIALE });
    window.history.replaceState(null, '', versoRitmo(ritmo.id));
    const cache = creaClienteQuery();
    render(
      <QueryClientProvider client={cache}>
        <Pagina motore={new MotoreAudio(BRANO_INIZIALE)} bozza={creaBozza(BRANO_INIZIALE)} />
      </QueryClientProvider>,
    );
    await screen.findByRole('heading', { level: 1, name: 'Vecchio' });
    let consegna = () => {};
    const finoA = new Promise<void>((r) => { consegna = r; });
    const diretta = globalThis.fetch;
    let lette = 0;
    vi.stubGlobal('fetch', async (url: string, opzioni: RequestInit = {}) => {
      const risposta = await diretta(url, opzioni);
      if (url.endsWith(ritmo.id) && opzioni.method === undefined) {
        lette++;
        await finoA;
      }
      return risposta;
    });
    void cache.refetchQueries({ queryKey: ['ritmi', 'singolo'] });
    await waitFor(() => expect(lette).toBe(1));
    salva('Nuovo');
    await screen.findByRole('heading', { level: 1, name: 'Nuovo' });
    await act(async () => {
      consegna();
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Nuovo');
  });

  it('senza rete il salvataggio fallisce subito, invece di restare in attesa', async () => {
    monta();
    await screen.findByText(/Ancora nessun ritmo/);
    window.dispatchEvent(new Event('offline'));
    try {
      intercetta = async () => { throw new TypeError('rete assente'); };
      salva('Mio');
      expect(await screen.findByText(/Il server non risponde/)).toBeTruthy();
    } finally {
      window.dispatchEvent(new Event('online'));
    }
  });

  it('un errore di validazione del server arriva leggibile', async () => {
    monta();
    salva('   ');
    expect(await screen.findByText(/Il nome non può essere vuoto/)).toBeTruthy();
    expect(archivio.elenca()).toHaveLength(0);
  });

  it('cambiando vista il focus va sul titolo e la bozza si ritrova com\'era', async () => {
    const { id } = archivio.crea({ nome: 'Altro', brano: altro });
    monta();
    fireEvent.click(screen.getByRole('button', { name: 'Snare, passo 3, spento' }));
    act(() => naviga(versoRitmo(id)));
    const titolo = await screen.findByRole('heading', { level: 1, name: 'Altro' });
    expect(document.activeElement).toBe(titolo);
    act(() => window.history.back());
    await screen.findByRole('heading', { level: 1, name: 'Bozza' });
    expect(screen.getByRole('button', { name: 'Snare, passo 3, acceso' })).toBeTruthy();
  });

  it('passando fra due ritmi già in cache ognuno ha il proprio editor', async () => {
    const uno = archivio.crea({ nome: 'Uno', brano: BRANO_INIZIALE });
    const due = archivio.crea({ nome: 'Due', brano: altro });
    window.history.replaceState(null, '', versoRitmo(uno.id));
    monta();
    await screen.findByRole('heading', { level: 1, name: 'Uno' });
    act(() => naviga(versoRitmo(due.id)));
    await screen.findByRole('heading', { level: 1, name: 'Due' });
    act(() => naviga(versoRitmo(uno.id)));
    expect(screen.getByRole('heading', { level: 1, name: 'Uno' })).toBeTruthy();
    expect(screen.getByLabelText('Nome del ritmo')).toHaveProperty('value', 'Uno');
    expect(screen.getByText('120 bpm', { selector: 'output' })).toBeTruthy();
  });

  it('un collegamento gestisce solo il clic semplice e non ripete l\'indirizzo corrente', async () => {
    const { id } = archivio.crea({ nome: 'Meta', brano: altro });
    monta();
    const meta = await screen.findByRole('link', { name: 'Meta' });
    // jsdom non apre schede: qui basta che l'indirizzo non cambi e che l'evento resti al browser.
    const alBrowser = vi.fn((e: Event) => e.defaultPrevented);
    window.addEventListener('click', alBrowser);
    for (const tasto of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }]) fireEvent.click(meta, tasto);
    window.removeEventListener('click', alBrowser);
    expect(alBrowser.mock.results.map((r) => r.value)).toEqual([false, false, false, false]);
    expect(window.location.pathname).toBe('/');
    fireEvent.click(meta);
    expect(window.location.pathname).toBe(versoRitmo(id));
    const voci = window.history.length;
    fireEvent.click(await screen.findByRole('link', { name: 'Meta' }));
    expect(window.history.length).toBe(voci);
  });

  it('se l\'utente è già altrove il titolo non gli toglie il focus', async () => {
    const { id } = archivio.crea({ nome: 'Lento', brano: altro });
    monta();
    const esterno = document.body.appendChild(document.createElement('input'));
    try {
      act(() => esterno.focus());
      act(() => naviga(versoRitmo(id)));
      await screen.findByRole('heading', { level: 1, name: 'Lento' });
      expect(document.activeElement).toBe(esterno);
    } finally {
      esterno.remove();
    }
  });

  it('durante il salvataggio il pulsante premuto si dichiara disabilitato e tiene il focus', async () => {
    const { id } = archivio.crea({ nome: 'Mio', brano: BRANO_INIZIALE });
    window.history.replaceState(null, '', versoRitmo(id));
    monta();
    const pulsante = await screen.findByRole('button', { name: 'Salva modifiche' });
    let sblocca: (() => void) | null = null;
    let invii = 0;
    intercetta = async (_url, opzioni) => {
      if (opzioni?.method !== 'PUT') return;
      invii++;
      await new Promise<void>((r) => { sblocca = r; });
    };
    act(() => pulsante.focus());
    fireEvent.click(pulsante);
    await waitFor(() => expect(pulsante.getAttribute('aria-disabled')).toBe('true'));
    // jsdom lascia il focus anche a un pulsante con disabled, il browser no: qui si esclude quell'attributo.
    expect(pulsante.matches(':disabled')).toBe(false);
    expect(document.activeElement).toBe(pulsante);
    fireEvent.click(pulsante);
    await waitFor(() => expect(sblocca).not.toBeNull());
    sblocca!();
    await screen.findByText('Salvato');
    expect(pulsante.getAttribute('aria-disabled')).toBe('false');
    expect(archivio.trova(id)?.versione).toBe(2);
    // La versione non basta: un secondo invio partito da quella vecchia sarebbe stato rifiutato.
    expect(invii).toBe(1);
  });

  /* Porta l'editor al conflitto e preme «Carica l'altra versione», con la lettura ferma finché non si sblocca. */
  const letturaInAttesa = async () => {
    const { id } = archivio.crea({ nome: 'Conteso', brano: BRANO_INIZIALE });
    window.history.replaceState(null, '', versoRitmo(id));
    monta();
    await screen.findByRole('heading', { level: 1, name: 'Conteso' });
    archivio.aggiorna(id, 1, { nome: 'Conteso', brano: altro });
    salva('Il mio');
    const carica = await screen.findByRole('button', { name: 'Carica l\'altra versione' });
    let sblocca: (() => void) | null = null;
    intercetta = async (url, opzioni) => {
      if (opzioni?.method === undefined && url.endsWith(id)) await new Promise<void>((r) => { sblocca = r; });
      if (opzioni?.method === 'PUT') await new Promise(() => {});
    };
    act(() => carica.focus());
    fireEvent.click(carica);
    await waitFor(() => expect(sblocca).not.toBeNull());
    return { id, sblocca: () => sblocca!() };
  };

  it('premere Salva mentre si carica l\'altra versione non blocca i salvataggi seguenti', async () => {
    const { id, sblocca } = await letturaInAttesa();
    fireEvent.click(screen.getByRole('button', { name: 'Salva modifiche' }));
    sblocca();
    await waitFor(() => expect(screen.getByText(`${altro.bpm} bpm`, { selector: 'output' })).toBeTruthy());
    intercetta = async () => {};
    fireEvent.click(screen.getByRole('button', { name: 'Salva modifiche' }));
    await waitFor(() => expect(archivio.trova(id)?.versione).toBe(3));
  });

  it('l\'altra versione che arriva non sposta il focus di chi è già altrove', async () => {
    const { sblocca } = await letturaInAttesa();
    const cella = screen.getByRole('button', { name: /^Snare, passo 3/ });
    act(() => cella.focus());
    sblocca();
    await waitFor(() => expect(screen.getByText(`${altro.bpm} bpm`, { selector: 'output' })).toBeTruthy());
    await act(() => new Promise((r) => setTimeout(r, 30)));
    expect(document.activeElement).toBe(cella);
  });

  it('se il primo caricamento fallisce il collegamento col focus resta al suo posto', async () => {
    vi.resetModules();
    const { Pagina: PaginaNuova } = await import('../src/ui/Pagina.tsx');
    window.history.replaceState(null, '', versoRitmo(crypto.randomUUID()));
    let sblocca = () => {};
    const attesa = new Promise<void>((r) => { sblocca = r; });
    intercetta = async () => { await attesa; throw new ErroreApi(400, 'Guasto'); };
    render(
      <QueryClientProvider client={creaClienteQuery()}>
        <PaginaNuova motore={new MotoreAudio(BRANO_INIZIALE)} bozza={creaBozza(BRANO_INIZIALE)} />
      </QueryClientProvider>,
    );
    const torna = screen.getByRole('link', { name: 'Torna alla bozza' });
    act(() => torna.focus());
    sblocca();
    await screen.findByRole('heading', { level: 1, name: 'Il ritmo non si è caricato' });
    expect(document.activeElement).toBe(torna);
  });

  it('Salva come nuovo sparisce con l\'avviso e lascia il focus sul nome', async () => {
    const { id } = archivio.crea({ nome: 'Mio', brano: BRANO_INIZIALE });
    window.history.replaceState(null, '', versoRitmo(id));
    monta();
    await screen.findByRole('heading', { level: 1, name: 'Mio' });
    archivio.elimina(id);
    salva('Mio');
    const pulsante = await screen.findByRole('button', { name: 'Salva come nuovo' });
    intercetta = () => new Promise(() => {});
    act(() => pulsante.focus());
    fireEvent.click(pulsante);
    await waitFor(() => expect(pulsante.isConnected).toBe(false));
    expect(document.activeElement).toBe(screen.getByLabelText('Nome del ritmo'));
  });

  it('Riprova nella libreria lascia il focus sul titolo dell\'elenco', async () => {
    intercetta = async () => { throw new ErroreApi(400, 'Guasto'); };
    monta();
    const pulsante = await screen.findByRole('button', { name: 'Riprova' });
    intercetta = async () => {};
    act(() => pulsante.focus());
    fireEvent.click(pulsante);
    await screen.findByText(/Ancora nessun ritmo/);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Libreria' }));
  });

  it('Riprova su un ritmo porta il focus sul titolo, anche se non si è mai cambiato indirizzo', async () => {
    // Moduli nuovi: le prove precedenti hanno già navigato, e il titolo prenderebbe il focus per quello.
    vi.resetModules();
    const { Pagina: PaginaNuova } = await import('../src/ui/Pagina.tsx');
    const { id } = archivio.crea({ nome: 'Lontano', brano: altro });
    window.history.replaceState(null, '', versoRitmo(id));
    intercetta = async () => { throw new ErroreApi(400, 'Guasto'); };
    render(
      <QueryClientProvider client={creaClienteQuery()}>
        <PaginaNuova motore={new MotoreAudio(BRANO_INIZIALE)} bozza={creaBozza(BRANO_INIZIALE)} />
      </QueryClientProvider>,
    );
    const pulsante = await screen.findByRole('button', { name: 'Riprova' });
    expect(document.activeElement).toBe(document.body);
    let sblocca = () => {};
    const attesa = new Promise<void>((r) => { sblocca = r; });
    intercetta = () => attesa;
    act(() => pulsante.focus());
    fireEvent.click(pulsante);
    const inAttesa = await screen.findByRole('heading', { level: 1, name: 'Caricamento del ritmo' });
    expect(document.activeElement).toBe(inAttesa);
    sblocca();
    const arrivato = await screen.findByRole('heading', { level: 1, name: 'Lontano' });
    expect(document.activeElement).toBe(arrivato);
  });

  it('un ritmo inesistente e un indirizzo sbagliato lo dicono', async () => {
    window.history.replaceState(null, '', versoRitmo(crypto.randomUUID()));
    monta();
    await screen.findByRole('heading', { level: 1, name: 'Ritmo inesistente' });
    act(() => naviga('/altrove'));
    expect(screen.getByRole('heading', { level: 1, name: 'Pagina inesistente' })).toBeTruthy();
  });
});
