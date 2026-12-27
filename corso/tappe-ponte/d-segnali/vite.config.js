import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

/*
 * Un modulo ES non si carica da file://, uno script classico sì. L'uscita è quindi una funzione
 * eseguita subito, e nella pagina `defer` conserva l'unica cosa che serviva del tipo modulo:
 * partire a documento letto. Anche `crossorigin` va tolto, perché da file:// blocca il foglio di stile.
 */
const scriptClassico = {
  name: 'script-classico',
  apply: 'build',
  enforce: 'post',
  transformIndexHtml: (html) => html.replace('type="module" crossorigin', 'defer').replaceAll(' crossorigin', ''),
};

export default defineConfig({
  plugins: [svelte(), scriptClassico],
  base: './',
  server: { port: 5314 },
  build: {
    modulePreload: false,
    cssCodeSplit: false, // altrimenti, con uno script classico, il foglio di stile finisce dentro il JavaScript
    rolldownOptions: { output: { format: 'iife' } },
  },
});
