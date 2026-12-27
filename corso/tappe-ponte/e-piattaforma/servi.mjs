// Server statico minimo: node servi.mjs, poi http://localhost:5315
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RADICE = fileURLToPath(new URL('.', import.meta.url));
const PORTA = Number(process.env.PORTA ?? 5315);
// Il tipo conta: un modulo servito senza un tipo JavaScript viene rifiutato dal browser.
const TIPI = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};

createServer(async (richiesta, risposta) => {
  try {
    const { pathname } = new URL(richiesta.url ?? '/', 'http://localhost');
    const file = normalize(join(RADICE, decodeURIComponent(pathname.endsWith('/') ? `${pathname}index.html` : pathname)));
    const tipo = TIPI[extname(file)];
    if (!file.startsWith(RADICE.endsWith(sep) ? RADICE : RADICE + sep) || !tipo) throw new Error('non servito');
    const corpo = await readFile(file);
    // no-cache: il browser conserva ma ricontrolla. La copia per l'uso senza rete la tiene il service worker.
    risposta.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-cache' }).end(corpo);
  } catch {
    risposta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Non trovato');
  }
}).listen(PORTA, '127.0.0.1', () => console.log(`http://localhost:${PORTA}`));
