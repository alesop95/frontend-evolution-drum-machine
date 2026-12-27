import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/*
 * Vite sostituisce webpack-dev-server nell'era moderna (2021+).
 * La differenza principale: Vite non bundla in sviluppo.
 * Serve i moduli ES nativi direttamente al browser tramite
 * HTTP/2, trasformando solo i file richiesti nel momento in cui
 * vengono importati (on-demand). HMR è istantaneo perché
 * invalidare un modulo non richiede riprocessare l'intero grafo.
 * In produzione usa Rollup per produrre bundle ottimizzati.
 */
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist'
  }
});
