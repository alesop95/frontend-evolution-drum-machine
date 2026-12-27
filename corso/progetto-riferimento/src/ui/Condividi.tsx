import { useState } from 'react';
import { indirizzoDi, scriviIndirizzo } from '../dominio/indirizzo.ts';
import type { Brano } from '../dominio/tipi.ts';

export function Condividi({ brano }: { brano: Brano }) {
  // Si ricorda quale brano è stato copiato: alla prima modifica il messaggio sparisce da solo.
  const [copiato, setCopiato] = useState<{ brano: Brano; negliAppunti: boolean } | null>(null);

  const copia = async () => {
    // Prima nella barra: se gli appunti sono vietati, l'indirizzo si può ancora copiare da lì.
    scriviIndirizzo(brano);
    let negliAppunti = true;
    try {
      await navigator.clipboard.writeText(indirizzoDi(brano));
    } catch {
      negliAppunti = false;
    }
    setCopiato({ brano, negliAppunti });
  };

  return (
    <div className="uscita">
      <div className="gruppo">
        <button type="button" onClick={copia}>Copia indirizzo</button>
      </div>
      <p className="nota" role="status">
        {copiato?.brano !== brano
          ? 'L\'indirizzo contiene tutto il ritmo e non passa da nessun server.'
          : copiato.negliAppunti
            ? 'Indirizzo copiato: chi lo apre trova questo ritmo.'
            : 'Il browser non permette di copiare. L\'indirizzo di questo ritmo è nella barra del browser.'}
      </p>
    </div>
  );
}
