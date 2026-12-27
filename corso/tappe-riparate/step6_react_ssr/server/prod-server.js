/*
 * server/prod-server.js - Server di produzione, assente nella tappa originale.
 *
 * Differenza dal server di sviluppo: niente Vite. Template, bundle del client e modulo del server
 * sono i file prodotti da `npm run build`, letti una volta sola all'avvio.
 */
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from '../dist/server/entry-server.js';

const CLIENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist/client');
const template = fs.readFileSync(path.join(CLIENT, 'index.html'), 'utf-8');

const app = express();

// Anche per /index.html, che su disco è il template con i segnaposto ancora vuoti.
app.get(['/', '/index.html'], (req, res) => {
  const { html, ssrState } = render(req.originalUrl);
  // Senza questa sostituzione una stringa "</script>" nello stato chiuderebbe il tag.
  const stato = JSON.stringify(ssrState).replaceAll('<', '\\u003c');
  // Le funzioni evitano che "$&" e simili nel testo vengano interpretati da replace.
  const pagina = template
    .replace('<!--ssr-outlet-->', () => html)
    .replace('<!--ssr-state-->', () => `<script>window.__SSR_STATE__ = ${stato}</script>`);
  res.type('html').send(pagina);
});

// Solo assets/: servire tutta la cartella lascerebbe raggiungibile il template, per esempio da /%69ndex.html.
app.use('/assets', express.static(path.join(CLIENT, 'assets')));

const porta = Number(process.env.PORT ?? 3000);
app.listen(porta, () => console.log(`SSR di produzione: http://localhost:${porta}`));
