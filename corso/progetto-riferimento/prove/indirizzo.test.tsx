// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { caricaBrano, salvaBrano } from '../src/dominio/archivio.ts';
import { MODELLI } from '../src/dominio/brano.ts';
import { codifica } from '../src/dominio/codifica.ts';
import { leggiIndirizzo } from '../src/dominio/indirizzo.ts';
import { cursore, monta, premi } from './finto.tsx';

const MIO = { ...MODELLI[0].brano, bpm: 99 };
const ALTRUI = MODELLI[1].brano;
const FRAMMENTO = `#ritmo=${codifica(ALTRUI)}`;

beforeEach(() => { localStorage.clear(); salvaBrano(MIO); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); history.replaceState(null, '', '/'); });

const apri = (frammento: string) => {
  history.replaceState(null, '', `/${frammento}`);
  return monta({ branoIniziale: MIO, condiviso: leggiIndirizzo() });
};

describe('aprire un indirizzo', () => {
  it('mostra il ritmo condiviso senza toccare quello salvato, e Annulla riporta al proprio', () => {
    apri(FRAMMENTO);
    expect(cursore('Tempo').value).toBe('88');
    expect(caricaBrano()).toEqual(MIO);
    fireEvent.click(premi('Annulla'));
    expect(cursore('Tempo').value).toBe('99');
    expect(caricaBrano()).toEqual(MIO);
    expect(location.hash).toBe('');
  });

  it('Annulla e poi Ripeti tornano al ritmo condiviso, che resta di chi l\'ha mandato', () => {
    apri(FRAMMENTO);
    fireEvent.click(premi('Annulla'));
    fireEvent.click(premi('Ripeti'));
    expect(cursore('Tempo').value).toBe('88');
    expect(caricaBrano()).toEqual(MIO);
  });

  it('alla prima modifica il ritmo diventa proprio: si salva e l\'indirizzo non lo descrive più', () => {
    apri(FRAMMENTO);
    fireEvent.click(premi('Silenzia Kick'));
    expect(caricaBrano()?.bpm).toBe(88);
    expect(location.hash).toBe('');
  });

  it('annullare la prima modifica salva ciò che si vede, non la modifica annullata', () => {
    apri(FRAMMENTO);
    fireEvent.click(premi('Silenzia Kick'));
    fireEvent.click(premi('Annulla'));
    expect(caricaBrano()).toEqual(ALTRUI);
  });

  it.each([
    ['troncato', FRAMMENTO.slice(0, -5)],
    ['con caratteri estranei', FRAMMENTO.replace('=', '=%')],
  ])('un frammento %s lascia il brano salvato e dice perché', (_, frammento) => {
    apri(frammento);
    expect(cursore('Tempo').value).toBe('99');
    expect(caricaBrano()).toEqual(MIO);
    expect(screen.getByRole('alert').textContent).toContain('incompleto o contiene caratteri estranei');
  });

  it('un frammento che non parla di ritmi si ignora', () => {
    apri('#titolo-griglia');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(location.hash).toBe('#titolo-griglia');
  });

  it('incollato in una pagina già aperta si legge senza ricaricare', () => {
    apri('');
    act(() => {
      history.replaceState(null, '', `/${FRAMMENTO}`);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(cursore('Tempo').value).toBe('88');
    expect(caricaBrano()).toEqual(MIO);
    fireEvent.click(premi('Annulla'));
    fireEvent.click(premi('Ripeti'));
    expect(cursore('Tempo').value).toBe('88');
    expect(caricaBrano()).toEqual(MIO);
  });

  it('fra due ritmi condivisi l\'indirizzo descrive sempre quello che si vede', () => {
    apri(FRAMMENTO);
    const altro = `#ritmo=${codifica(MODELLI[2].brano)}`;
    act(() => {
      history.replaceState(null, '', `/${altro}`);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    fireEvent.click(premi('Annulla'));
    expect(cursore('Tempo').value).toBe('88');
    expect(location.hash).toBe(FRAMMENTO);
    fireEvent.click(premi('Ripeti'));
    expect(location.hash).toBe(altro);
    fireEvent.click(premi('Annulla'));
    fireEvent.click(premi('Annulla'));
    expect(location.hash).toBe('');
    expect(caricaBrano()).toEqual(MIO);
  });
});

describe('Copia indirizzo', () => {
  it('scrive negli appunti un indirizzo che si riapre uguale', async () => {
    const writeText = vi.fn(async (_: string) => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    apri('');
    await act(async () => fireEvent.click(premi('Copia indirizzo')));
    expect(writeText).toHaveBeenCalledWith(`${location.origin}/#ritmo=${codifica(MIO)}`);
    expect(screen.getByText(/Indirizzo copiato/)).toBeTruthy();
    expect(leggiIndirizzo()).toEqual({ brano: MIO });
  });

  it('se gli appunti sono vietati l\'indirizzo resta nella barra e il messaggio lo dice', async () => {
    vi.stubGlobal('navigator', {});
    apri('');
    await act(async () => fireEvent.click(premi('Copia indirizzo')));
    expect(screen.getByText(/barra del browser/)).toBeTruthy();
    expect(leggiIndirizzo()).toEqual({ brano: MIO });
  });
});
