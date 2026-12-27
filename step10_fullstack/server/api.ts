import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { problemiDi, schemaNuovoRitmo, type Errore, type NuovoRitmo } from '../condiviso/schema.ts';
import type { ArchivioRitmi } from './archivio.ts';

export const CORPO_MASSIMO = 64 * 1024;

/* Un errore previsto porta con sé la risposta. Tutto il resto è un difetto e diventa un 500 muto. */
class ErroreHttp extends Error {
  stato: number;
  corpo: Errore;
  constructor(stato: number, titolo: string, problemi: Errore['problemi'] = []) {
    super(titolo);
    this.stato = stato;
    this.corpo = { titolo, problemi };
  }
}

const etagVersione = (versione: number): string => `"v${versione}"`;

export function creaApi(archivio: ArchivioRitmi, registra: (errore: unknown) => void = console.error) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    try {
      await smista(archivio, req, res);
    } catch (errore) {
      if (errore instanceof ErroreHttp) {
        rispondi(res, errore.stato, errore.corpo);
        // Il resto del corpo si legge e si butta: chiudere mentre il client sta ancora inviando gli
        // farebbe ricevere un errore di rete al posto della risposta. Il limite è requestTimeout.
        req.resume();
        return;
      }
      // Chi chiude la connessione a metà invio non aspetta una risposta, e non è un difetto del server.
      if (req.errored) return;
      // Il dettaglio va nel registro, non al client: può contenere percorsi, SQL o dati.
      registra(errore);
      if (res.headersSent) res.destroy();
      else rispondi(res, 500, { titolo: 'Errore interno', problemi: [] });
    }
  };
}

async function smista(archivio: ArchivioRitmi, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const percorso = (req.url ?? '/').split('?')[0];
  // Node non invia il corpo di una risposta a HEAD: per il resto è una GET.
  const metodo = req.method === 'HEAD' ? 'GET' : (req.method ?? 'GET');

  if (percorso === '/api/salute') {
    consenti(metodo, ['GET'], res);
    archivio.elenca(); // Se il database non risponde, il servizio non è in salute.
    return rispondi(res, 200, { stato: 'ok' });
  }

  if (percorso === '/api/ritmi') {
    consenti(metodo, ['GET', 'POST'], res);
    if (metodo === 'GET') {
      const elenco = archivio.elenca();
      const etag = `"${createHash('sha256').update(JSON.stringify(elenco)).digest('base64url').slice(0, 22)}"`;
      return rispondiCondizionale(req, res, etag, elenco);
    }
    controllaOrigine(req);
    const ritmo = archivio.crea(await leggiRitmo(req));
    res.setHeader('Location', `/api/ritmi/${ritmo.id}`);
    res.setHeader('ETag', etagVersione(ritmo.versione));
    return rispondi(res, 201, ritmo);
  }

  const id = /^\/api\/ritmi\/([0-9a-f-]{36})$/.exec(percorso ?? '')?.[1];
  if (!id) throw new ErroreHttp(404, 'Risorsa inesistente');
  consenti(metodo, ['GET', 'PUT', 'DELETE'], res);

  if (metodo === 'GET') {
    const ritmo = archivio.trova(id);
    if (!ritmo) throw new ErroreHttp(404, 'Ritmo inesistente');
    return rispondiCondizionale(req, res, etagVersione(ritmo.versione), ritmo);
  }

  controllaOrigine(req);
  if (metodo === 'DELETE') {
    if (!archivio.elimina(id)) throw new ErroreHttp(404, 'Ritmo inesistente');
    res.writeHead(204).end();
    return;
  }

  const condizione = req.headers['if-match'];
  if (condizione === undefined) throw new ErroreHttp(428, 'Serve If-Match con la versione di partenza');
  // Un ETag debole o malformato non può coincidere con una versione. Si rifiuta anche `*`, che vuol dire
  // "qualunque versione": è proprio la sovrascrittura alla cieca che questa API esclude.
  const attesa = /^"v([1-9]\d*)"$/.exec(condizione)?.[1];
  if (!attesa) throw new ErroreHttp(412, 'If-Match non indica una versione di questo ritmo');
  const esito = archivio.aggiorna(id, Number(attesa), await leggiRitmo(req));
  if (esito.esito === 'assente') throw new ErroreHttp(404, 'Ritmo inesistente');
  if (esito.esito === 'conflitto') throw new ErroreHttp(412, 'Il ritmo è stato modificato nel frattempo');
  res.setHeader('ETag', etagVersione(esito.ritmo.versione));
  return rispondi(res, 200, esito.ritmo);
}

function consenti(metodo: string, ammessi: string[], res: ServerResponse): void {
  if (ammessi.includes(metodo)) return;
  res.setHeader('Allow', ammessi.join(', ').replace('GET', 'GET, HEAD'));
  throw new ErroreHttp(405, 'Metodo non ammesso');
}

/*
 * Il browser aggiunge Origin a ogni scrittura e una pagina non può falsificarlo. Un programma da
 * riga di comando può ometterlo, ma non porta con sé i cookie di un utente: non è il caso da cui
 * questo controllo difende.
 */
function controllaOrigine(req: IncomingMessage): void {
  const origine = req.headers.origin;
  if (origine === undefined) return;
  if (!URL.canParse(origine) || new URL(origine).host !== req.headers.host) {
    throw new ErroreHttp(403, 'Origine non ammessa');
  }
}

async function leggiRitmo(req: IncomingMessage): Promise<NuovoRitmo> {
  if (req.headers['content-type']?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    throw new ErroreHttp(415, 'Il corpo deve essere application/json');
  }
  // Si conta mentre arriva: con un corpo a blocchi Content-Length manca. Senza destroyOnReturn: false
  // uscire dal ciclo distruggerebbe la richiesta e la connessione, prima della risposta.
  const pezzi: Buffer[] = [];
  let dimensione = 0;
  for await (const pezzo of req.iterator({ destroyOnReturn: false }) as AsyncIterable<Buffer>) {
    dimensione += pezzo.length;
    if (dimensione > CORPO_MASSIMO) throw new ErroreHttp(413, 'Corpo troppo grande');
    pezzi.push(pezzo);
  }

  let dato: unknown;
  try {
    dato = JSON.parse(Buffer.concat(pezzi).toString('utf8'));
  } catch {
    throw new ErroreHttp(400, 'JSON non valido');
  }
  const esito = schemaNuovoRitmo.safeParse(dato);
  if (!esito.success) throw new ErroreHttp(422, 'Dati non validi', problemiDi(esito.error));
  return esito.data;
}

/* no-cache non vieta di conservare: obbliga a richiedere conferma, che con l'ETag costa un 304 vuoto. */
function rispondiCondizionale(req: IncomingMessage, res: ServerResponse, etag: string, corpo: unknown): void {
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'no-cache');
  const noti = req.headers['if-none-match']?.split(',').map((e) => e.trim().replace(/^W\//, ''));
  if (noti?.includes(etag) || noti?.includes('*')) {
    res.writeHead(304).end();
    return;
  }
  rispondi(res, 200, corpo);
}

function rispondi(res: ServerResponse, stato: number, corpo: unknown): void {
  if (!res.hasHeader('Cache-Control')) res.setHeader('Cache-Control', 'no-store');
  res.writeHead(stato, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(corpo));
}
