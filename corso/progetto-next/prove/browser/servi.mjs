/*
 * Un server statico qualunque: file, gzip e 404.html. Serve la build com'è, senza Node di Next.
 *   node prove/browser/servi.mjs      http://localhost:4622
 */
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/x-component' };
export const OUT = fileURLToPath(new URL('../../out', import.meta.url));

/* `annota` riceve percorso e byte compressi di ogni risposta: è così che misura.mjs pesa le pagine. */
export function servi(cartella, porta, annota = () => {}) {
  const radice = resolve(cartella);
  return createServer(async (richiesta, risposta) => {
    let percorso = richiesta.url;
    let file;
    let stato = 200;
    let dati;
    try {
      percorso = decodeURIComponent(new URL(richiesta.url, 'http://x').pathname);
      file = join(radice, percorso.endsWith('/') ? `${percorso}index.html` : percorso);
      if (!file.startsWith(radice + sep)) throw new Error('fuori dalla cartella');
      if ((await stat(file)).isDirectory()) return risposta.writeHead(308, { Location: `${percorso}/` }).end();
      dati = await readFile(file);
    } catch {
      stato = 404;
      file = join(radice, '404.html');
      dati = await readFile(file).catch(() => Buffer.from('404'));
    }
    const compresso = gzipSync(dati);
    // Next anticipa i collegamenti anche con HEAD, che non trasferisce il corpo.
    if (richiesta.method === 'GET') annota(percorso, compresso.length);
    return risposta.writeHead(stato, { 'Content-Type': TIPI[extname(file)] ?? 'application/octet-stream', 'Content-Encoding': 'gzip' }).end(compresso);
  }).listen(porta, '127.0.0.1');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  servi(OUT, 4622);
  console.log('http://localhost:4622');
}
