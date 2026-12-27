import { useCallback, useEffect, useReducer, useState } from 'react';
import type { MotoreAudio } from '../audio/motore.ts';
import { salvaBrano } from '../dominio/archivio.ts';
import { nuovaStoria, riduciStoria } from '../dominio/storia.ts';
import type { Brano, Voce } from '../dominio/tipi.ts';
import { useInRiproduzione } from '../ganci/useRiproduzione.ts';
import { Griglia } from './Griglia.tsx';
import { Modelli } from './Modelli.tsx';
import { Oscilloscopio } from './Oscilloscopio.tsx';
import { Trasporto } from './Trasporto.tsx';

interface Props {
  motore: MotoreAudio;
  branoIniziale: Brano;
}

export function App({ motore, branoIniziale }: Props) {
  const [storia, invia] = useReducer(riduciStoria, branoIniziale, nuovaStoria);
  const [errore, setErrore] = useState<string | null>(null);
  const inRiproduzione = useInRiproduzione(motore);
  const brano = storia.presente;

  // Effetto perché sincronizza due sistemi esterni a React, il motore e l'archivio.
  useEffect(() => {
    motore.aggiorna(brano);
    salvaBrano(brano);
  }, [motore, brano]);

  useEffect(() => motore.ferma, [motore]);

  const segnala = useCallback(() => {
    setErrore('Il browser non ha avviato l\'audio. Controlla le autorizzazioni della pagina e riprova.');
  }, []);

  const alterna = () => {
    setErrore(null);
    if (inRiproduzione) motore.ferma();
    else motore.avvia().catch(segnala);
  };

  const ascolta = useCallback((voce: Voce, guadagno: number) => {
    motore.prova(voce, guadagno).then(() => setErrore(null), segnala);
  }, [motore, segnala]);

  return (
    <main className="pagina">
      <header className="testata">
        <h1>Drum machine</h1>
        <p>Tappa 9: React, TypeScript e un motore audio che non dipende da React.</p>
      </header>

      <div className="macchina">
        <Trasporto
          bpm={brano.bpm}
          swing={brano.swing}
          inRiproduzione={inRiproduzione}
          annullabile={storia.passato.length > 0}
          ripetibile={storia.futuro.length > 0}
          invia={invia}
          onAlterna={alterna}
        />
        {errore && <p className="errore" role="alert">{errore}</p>}

        <Griglia tracce={brano.tracce} motore={motore} invia={invia} onAscolta={ascolta} />
        <Oscilloscopio motore={motore} attivo={inRiproduzione} />
      </div>

      <div className="piede">
        <Modelli invia={invia} />
      </div>
    </main>
  );
}
