import type { Metadata } from 'next';
import { Collegamenti } from './Collegamenti.tsx';

export const metadata: Metadata = { title: 'Pagina inesistente - Drum machine' };

export default function NonTrovata() {
  return (
    <main className="pagina">
      <header className="testata">
        <h1>Drum machine</h1>
        <p>Questo indirizzo non esiste.</p>
      </header>
      <Collegamenti />
    </main>
  );
}
