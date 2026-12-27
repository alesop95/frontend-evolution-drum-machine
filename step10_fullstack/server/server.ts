import { createServer, type Server } from 'node:http';
import { creaApi } from './api.ts';
import type { ArchivioRitmi } from './archivio.ts';
import { creaStatici } from './statici.ts';

/*
 * script-src 'self' è la riga che conta: anche se un testo ostile finisse nella pagina come HTML,
 * il browser rifiuterebbe di eseguire gli script che contiene.
 */
const INTESTAZIONI = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

export function creaServer(
  archivio: ArchivioRitmi,
  radiceStatica: string,
  nomi: readonly string[],
  registra?: (errore: unknown) => void,
): Server {
  const api = creaApi(archivio, registra);
  const statici = creaStatici(radiceStatica);

  const server = createServer((req, res) => {
    for (const [nome, valore] of Object.entries(INTESTAZIONI)) res.setHeader(nome, valore);
    // Un dominio ostile può farsi puntare a questa macchina (DNS rebinding): per il browser la sua pagina e
    // questo server sono allora la stessa origine. Il nome in Host resta il suo, ed è ciò che lo tradisce.
    const nome = req.headers.host?.replace(/:\d+$/, '').toLowerCase();
    if (nome === undefined || !nomi.includes(nome)) {
      res.writeHead(421, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Nome non servito');
      return;
    }
    void (/^\/api(?=[/?]|$)/.test(req.url ?? '') ? api(req, res) : statici(req, res));
  });
  // Chi invia le intestazioni o il corpo a gocce non può tenere occupata una connessione per sempre.
  server.headersTimeout = 10_000;
  server.requestTimeout = 30_000;
  return server;
}
