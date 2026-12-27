import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, resolve, sep } from 'node:path';

const TIPI: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

/*
 * Serve la cartella prodotta dalla build. Un percorso senza estensione è una rotta del client e
 * riceve index.html; un file mancante resta un 404, altrimenti al posto dello script arriverebbe una
 * pagina HTML con stato 200, che il browser scarta segnalando il tipo e non il file che manca.
 */
export function creaStatici(radice: string) {
  const base = resolve(radice);

  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    let percorso: string;
    try {
      percorso = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/');
    } catch {
      res.writeHead(400).end();
      return;
    }
    const estensione = extname(percorso);
    const file = resolve(base, `.${estensione ? percorso : '/index.html'}`);
    // Dopo la risoluzione i `..` sono spariti: basta controllare di essere ancora dentro la radice.
    if (percorso.includes('\0') || !file.startsWith(base + sep)) {
      res.writeHead(404).end();
      return;
    }

    try {
      const contenuto = await readFile(file);
      res.writeHead(200, {
        'Content-Type': TIPI[extname(file)] ?? 'application/octet-stream',
        // Il nome degli asset contiene l'impronta del contenuto: un file nuovo ha un nome nuovo.
        'Cache-Control': percorso.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      });
      res.end(req.method === 'HEAD' ? undefined : contenuto);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Non trovato');
    }
  };
}
