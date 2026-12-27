import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/*
 * Un browser non carica moduli ES da file://. Come i bundle dell'epoca, l'uscita è uno script
 * classico (iife): la pagina di dist/ si apre con un doppio clic. `defer` conserva l'unica
 * proprietà dei moduli che serve qui, eseguire dopo la lettura dell'HTML.
 */
const scriptClassico = {
  name: 'script-classico',
  apply: 'build',
  enforce: 'post',
  transformIndexHtml: (html) => html
    .replace(/<script type="module" crossorigin/g, '<script defer')
    .replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"'),
};

export default defineConfig({
  base: './',
  plugins: [react(), scriptClassico],
  build: {
    modulePreload: false,
    cssCodeSplit: false, // con iife Vite metterebbe gli stili dentro lo script: meglio un file suo
    rolldownOptions: {
      output: {
        format: 'iife',
        entryFileNames: 'assets/macchina.js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});
