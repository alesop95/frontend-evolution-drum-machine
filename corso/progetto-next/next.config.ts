import type { NextConfig } from 'next';

// Next legge questa variabile dopo la configurazione: scritta qui vale per ogni comando e ogni sistema.
process.env.NEXT_TELEMETRY_DISABLED = '1';

export default {
  // Solo file: nessun server Node per servire pagine che non cambiano fra una richiesta e l'altra.
  output: 'export',
  // boom-bap/index.html invece di boom-bap.html: lo trova qualunque server statico.
  trailingSlash: true,
  // La build chiederebbe al registro npm se c'è una versione nuova, e lo sviluppo scriverebbe un AGENTS.md qui dentro.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Senza, Next risale fino al package-lock.json di corso/ e prende quella cartella come radice.
  turbopack: { root: import.meta.dirname },
} satisfies NextConfig;
