import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '../src/stile/macchina.css';
import '../src/stile/app.css';

export const metadata: Metadata = {
  title: 'Drum machine',
  description: 'Drum machine a sedici passi con sintesi Web Audio: una pagina statica per ogni ritmo di partenza.',
};

export default function Cornice({ children }: { children: ReactNode }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
