import type { z } from 'zod';
import {
  schemaElenco, schemaErrore, schemaRitmo,
  type Errore, type NuovoRitmo, type Ritmo, type VoceElenco,
} from '../../condiviso/schema.ts';

export class ErroreApi extends Error {
  readonly stato: number;
  readonly problemi: Errore['problemi'];
  constructor(stato: number, titolo: string, problemi: Errore['problemi'] = []) {
    super(titolo);
    this.stato = stato;
    this.problemi = problemi;
  }
}

/*
 * fetch rifiuta la promessa solo se la rete fallisce: un 404 o un 500 sono risposte riuscite e vanno
 * riconosciuti a mano. Anche la risposta buona passa dallo schema, perché client e server possono
 * essere di versioni diverse mentre un rilascio è in corso.
 */
async function chiedi(url: string, opzioni: RequestInit): Promise<Response> {
  const risposta = await fetch(url, opzioni);
  if (risposta.ok) return risposta;
  const errore = schemaErrore.safeParse(await risposta.json().catch(() => null));
  throw errore.success
    ? new ErroreApi(risposta.status, errore.data.titolo, errore.data.problemi)
    : new ErroreApi(risposta.status, `Il server ha risposto ${risposta.status}`);
}

async function leggi<S extends z.ZodType>(risposta: Response, schema: S): Promise<z.infer<S>> {
  return schema.parse(await risposta.json());
}

const corpo = (metodo: 'POST' | 'PUT', dati: NuovoRitmo, intestazioni: Record<string, string> = {}): RequestInit => ({
  method: metodo,
  headers: { 'Content-Type': 'application/json', ...intestazioni },
  body: JSON.stringify(dati),
});

export const elencaRitmi = async (signal: AbortSignal): Promise<VoceElenco[]> =>
  leggi(await chiedi('/api/ritmi', { signal }), schemaElenco);

export const leggiRitmo = async (id: string, signal: AbortSignal): Promise<Ritmo> =>
  leggi(await chiedi(`/api/ritmi/${id}`, { signal }), schemaRitmo);

export const creaRitmo = async (dati: NuovoRitmo): Promise<Ritmo> =>
  leggi(await chiedi('/api/ritmi', corpo('POST', dati)), schemaRitmo);

export const aggiornaRitmo = async (id: string, versione: number, dati: NuovoRitmo): Promise<Ritmo> =>
  leggi(await chiedi(`/api/ritmi/${id}`, corpo('PUT', dati, { 'If-Match': `"v${versione}"` })), schemaRitmo);

export const eliminaRitmo = async (id: string): Promise<void> => {
  try {
    await chiedi(`/api/ritmi/${id}`, { method: 'DELETE' });
  } catch (errore) {
    // Già eliminato altrove: lo stato richiesto è quello attuale, quindi non è un fallimento.
    if (!(errore instanceof ErroreApi && errore.stato === 404)) throw errore;
  }
};
