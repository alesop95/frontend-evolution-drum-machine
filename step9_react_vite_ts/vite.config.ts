import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Percorsi relativi: la cartella dist si può pubblicare anche in una sottocartella.
  base: './',
  server: { port: 5179 },
  // Senza questa riga Vitest consegna i CSS come testo vuoto e le prove di stile non leggono nulla.
  test: { css: true },
});
