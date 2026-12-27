import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ArchivioRitmi } from './archivio.ts';
import { leggiConfigurazione } from './configurazione.ts';
import { creaServer } from './server.ts';

const configurazione = leggiConfigurazione(process.env);
mkdirSync(dirname(configurazione.percorsoDati), { recursive: true });

const archivio = new ArchivioRitmi(configurazione.percorsoDati);
const server = creaServer(archivio, fileURLToPath(new URL('../dist', import.meta.url)), configurazione.nomi);

server.listen(configurazione.porta, configurazione.indirizzo, () => {
  const { indirizzo, porta, nomi } = configurazione;
  console.log(`In ascolto su ${indirizzo}, porta ${porta}. Nomi serviti: ${nomi.join(', ')}`);
});

/*
 * Arresto ordinato: niente connessioni nuove, le richieste in corso finiscono, poi si chiude il
 * database. Se qualcosa non si chiude entro dieci secondi si esce comunque, con un codice d'errore.
 */
let inArresto = false;
function arresta(): void {
  if (inArresto) return;
  inArresto = true;
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(() => {
    archivio.chiudi();
    console.log('Arresto completato');
  });
  server.closeIdleConnections();
}
process.on('SIGTERM', arresta);
process.on('SIGINT', arresta);
