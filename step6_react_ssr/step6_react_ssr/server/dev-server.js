/*
 * server/dev-server.js — Server Express con Vite middleware (sviluppo)
 *
 * Questo è il cuore dell'SSR: ogni richiesta HTTP al server
 * produce HTML React renderizzato lato server.
 *
 * Flusso per ogni richiesta GET /:
 *   1. Vite trasforma entry-server.jsx al volo (HMR)
 *   2. render() chiama renderToString(<App/>) → stringa HTML
 *   3. Express inserisce l'HTML nel template index.html
 *   4. Serializza ssrState in window.__SSR_STATE__
 *   5. Invia la risposta HTTP completa
 *
 * Il browser riceve HTML pieno e lo mostra SUBITO (FCP veloce).
 * Poi carica entry-client.jsx che chiama hydrateRoot().
 *
 * Per avviare: npm install && npm run dev
 * Apri http://localhost:3000
 */

import express    from 'express';
import { createServer as createViteServer } from 'vite';
import fs   from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

async function createServer() {
  const app = express();

  /* Vite in "middleware mode": gestisce HMR e trasformazioni al volo */
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'custom',
    root: ROOT,
  });

  app.use(vite.middlewares);

  app.use('*', async (req, res, next) => {
    try {
      const url = req.originalUrl;

      /* 1. Legge il template HTML (con i placeholder) */
      let template = fs.readFileSync(
        path.resolve(ROOT, 'index.html'), 'utf-8'
      );

      /* 2. Vite trasforma i link e gli import nel template */
      template = await vite.transformIndexHtml(url, template);

      /* 3. Carica entry-server.jsx trasformato da Vite */
      const { render } = await vite.ssrLoadModule('/src/entry-server.jsx');

      /* 4. Esegue renderToString() */
      const { html: appHtml, ssrState } = render(url);

      /* 5. Sostituisce i placeholder nel template */
      const finalHtml = template
        .replace('<!--ssr-outlet-->', appHtml)
        .replace(
          '<!--ssr-state-->',
          `<script>window.__SSR_STATE__ = ${JSON.stringify(ssrState)}</script>`
        );

      res.status(200).set({ 'Content-Type': 'text/html' }).send(finalHtml);

    } catch (e) {
      vite.ssrFixStacktrace(e);
      next(e);
    }
  });

  app.listen(3000, () => {
    console.log('SSR dev server: http://localhost:3000');
    console.log('FCP veloce: HTML completo dal server');
    console.log('TTI: dopo che React hydrateRoot() completa');
  });
}

createServer();
