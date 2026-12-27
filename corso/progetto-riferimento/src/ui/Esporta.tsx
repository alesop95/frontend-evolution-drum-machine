import { useState } from 'react';
import { esportaWav, type Forma } from '../audio/esporta.ts';
import type { Brano } from '../dominio/tipi.ts';

export function Esporta({ brano }: { brano: Brano }) {
  const [stato, setStato] = useState<'pronto' | 'in corso' | 'fallito'>('pronto');

  // aria-disabled e non disabled: il bottone appena premuto deve tenere il focus.
  const occupato = stato === 'in corso';

  const esporta = async (forma: Forma) => {
    if (occupato) return;
    setStato('in corso');
    try {
      scarica(await esportaWav(brano, forma), `ritmo-${brano.bpm}bpm-${forma}.wav`);
      setStato('pronto');
    } catch {
      setStato('fallito');
    }
  };

  return (
    <div className="uscita">
      <div className="gruppo">
        <button type="button" aria-disabled={occupato} onClick={() => esporta('ciclo')}>
          Esporta WAV da ripetere
        </button>
        <button type="button" aria-disabled={occupato} onClick={() => esporta('coda')}>
          Esporta WAV con la coda
        </button>
      </div>
      {stato === 'fallito'
        ? <p className="errore" role="alert">Il browser non è riuscito a preparare il file audio.</p>
        : <p className="nota">Il primo è un giro esatto della sequenza, il secondo lascia spegnere l'ultimo colpo.</p>}
    </div>
  );
}

function scarica(file: Blob, nome: string): void {
  const indirizzo = URL.createObjectURL(file);
  const collegamento = document.createElement('a');
  collegamento.href = indirizzo;
  collegamento.download = nome;
  collegamento.click();
  // Il browser legge il file dopo il clic: revocarlo subito può interrompere lo scaricamento.
  setTimeout(() => URL.revokeObjectURL(indirizzo), 10_000);
}
