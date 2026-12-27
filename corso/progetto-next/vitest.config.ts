import { defineConfig } from 'vitest/config';

// Senza `css: true` Vitest consegna i CSS come testo vuoto e le prove di stile non leggono nulla.
export default defineConfig({ test: { css: true } });
