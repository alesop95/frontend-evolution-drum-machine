import Link from 'next/link';
import { RITMI } from './ritmi.ts';

/* La pagina aperta resta nell'elenco, ma come testo: è lì che si legge quale ritmo si sta guardando. */
export function Collegamenti({ aperto }: { aperto?: string }) {
  return (
    <nav aria-labelledby="titolo-pagine">
      <h2 id="titolo-pagine">Pagine dei ritmi</h2>
      <ul className="modelli">
        {RITMI.map(({ slug, nome, brano }) => (
          <li key={slug}>
            {slug === aperto ? <span aria-current="page">{nome}</span> : <Link href={`/${slug}/`}>{nome}</Link>}
            <span className="nota">{brano.bpm} bpm</span>
          </li>
        ))}
      </ul>
    </nav>
  );
}
