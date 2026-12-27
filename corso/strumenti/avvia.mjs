// Serve il sito del corso e tutte le macchine dallo stesso indirizzo, solo su questa macchina.
// Uso: node strumenti/avvia.mjs [porta]
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { CORSO, PROGETTO } from './comune.mjs';
import { MACCHINE } from './macchine.mjs';

const porta = Number(process.argv[2] ?? process.env.PORT ?? 5200);
const TIPI = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};
const sito = join(CORSO, 'sito');
// Il sito non è nel repository: al primo avvio si costruisce.
if (!existsSync(join(sito, 'index.html'))) {
  const esito = spawnSync(process.execPath, [join(CORSO, 'strumenti', 'costruisci.mjs')], { stdio: 'inherit' });
  if (esito.status) process.exit(esito.status);
}
const macchine = new Map(MACCHINE.filter((m) => m.cartella).map((m) => [m.id.toLowerCase(), resolve(PROGETTO, m.cartella)]));

/** Percorso su disco di un indirizzo, oppure null se esce dalle cartelle servite. */
function trova(percorso) {
  const m = percorso.match(/^\/macchine\/([^/]+)(\/.*)?$/);
  const radice = m ? macchine.get(m[1].toLowerCase()) : sito;
  if (!radice) return null;
  const file = resolve(radice, `.${m ? m[2] ?? '/' : percorso}`);
  return file === radice || file.startsWith(radice + sep) ? file : null;
}

createServer((richiesta, risposta) => {
  const rifiuta = (codice, testo) => { risposta.writeHead(codice, { 'Content-Type': 'text/plain; charset=utf-8' }).end(testo); };
  if (richiesta.method !== 'GET' && richiesta.method !== 'HEAD') return rifiuta(405, 'Metodo non ammesso');
  let percorso;
  try { percorso = decodeURIComponent(new URL(richiesta.url, 'http://localhost').pathname); } catch { return rifiuta(400, 'Indirizzo non valido'); }
  if (percorso.includes('\0')) return rifiuta(400, 'Indirizzo non valido');
  let file = trova(percorso);
  let dati = file && statSync(file, { throwIfNoEntry: false });
  if (dati?.isDirectory()) {
    if (!percorso.endsWith('/')) {
      // Senza la barra finale gli indirizzi relativi della pagina partirebbero dalla cartella sbagliata.
      return risposta.writeHead(308, { Location: `${encodeURI(percorso).replace(/^\/+/, '/')}/` }).end();
    }
    file = join(file, 'index.html');
    dati = statSync(file, { throwIfNoEntry: false });
  }
  if (!dati?.isFile()) return rifiuta(404, 'Pagina non trovata');
  risposta.writeHead(200, {
    'Content-Type': TIPI[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'Content-Length': dati.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff',
  });
  if (richiesta.method === 'HEAD') return risposta.end();
  return createReadStream(file).on('error', () => risposta.destroy()).pipe(risposta);
}).listen(porta, '127.0.0.1', () => console.log(`Corso: http://localhost:${porta}/  Vetrina: http://localhost:${porta}/macchine.html`));
