import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Percorsi assoluti: da /ritmi/abc un riferimento relativo cercherebbe /ritmi/assets/...
  base: '/',
  server: {
    port: 5180,
    // Il browser vede una sola origine anche in sviluppo, quindi non serve alcuna regola CORS.
    // La forma a oggetto conserva Host: quella breve lo riscrive e il server, che lo confronta con
    // Origin, rifiuterebbe ogni scrittura.
    proxy: { '/api': { target: 'http://127.0.0.1:3009' } },
  },
  test: { css: true, include: ['prove/**/*.test.{ts,tsx}'] },
});
