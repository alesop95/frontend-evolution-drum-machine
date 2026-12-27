import type { Dispatch } from 'react';
import { MODELLI } from '../dominio/brano.ts';
import type { Azione } from '../dominio/tipi.ts';

export function Modelli({ invia }: { invia: Dispatch<Azione> }) {
  return (
    <section aria-labelledby="titolo-modelli">
      <h2 id="titolo-modelli">Ritmi di partenza</h2>
      <ul className="modelli">
        {MODELLI.map(({ nome, brano }) => (
          <li key={nome}>
            <button type="button" onClick={() => invia({ tipo: 'brano/carica', brano })}>{nome}</button>
            <span className="nota">{brano.bpm} bpm</span>
          </li>
        ))}
      </ul>
      <p className="nota">Un ritmo sostituisce tutti i pattern e la sequenza. Con Annulla torni indietro.</p>
    </section>
  );
}
