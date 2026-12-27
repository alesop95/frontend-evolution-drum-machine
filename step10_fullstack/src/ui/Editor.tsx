import { useCallback, useEffect, useReducer, useState } from 'react';
import type { Ritmo } from '../../condiviso/schema.ts';
import type { MotoreAudio } from '../audio/motore.ts';
import { nuovaStoria, riduciStoria } from '../dominio/storia.ts';
import type { Brano, Voce } from '../dominio/tipi.ts';
import { useInRiproduzione } from '../ganci/useRiproduzione.ts';
import { Griglia } from './Griglia.tsx';
import { Libreria } from './Libreria.tsx';
import { Modelli } from './Modelli.tsx';
import { Oscilloscopio } from './Oscilloscopio.tsx';
import { Salvataggio } from './Salvataggio.tsx';
import { Titolo } from './Titolo.tsx';
import { Trasporto } from './Trasporto.tsx';

interface Props {
  motore: MotoreAudio;
  /* Letto una volta sola, al montaggio: dopo, lo stato appartiene all'editor. */
  leggiIniziale: () => Brano;
  /* Il ritmo salvato che si sta modificando, oppure null per la bozza locale. */
  ritmo: Ritmo | null;
  onCambia?: (brano: Brano) => void;
}

export function Editor({ motore, leggiIniziale, ritmo, onCambia }: Props) {
  const [storia, invia] = useReducer(riduciStoria, leggiIniziale, (leggi) => nuovaStoria(leggi()));
  const [errore, setErrore] = useState<string | null>(null);
  const inRiproduzione = useInRiproduzione(motore);
  const brano = storia.presente;

  useEffect(() => {
    motore.aggiorna(brano);
    onCambia?.(brano);
  }, [motore, brano, onCambia]);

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
        <Titolo>{ritmo ? ritmo.nome : 'Bozza'}</Titolo>
        <p>{ritmo ? 'Ritmo salvato nella libreria.' : 'Resta in questo browser finché non la salvi nella libreria.'}</p>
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
      <Salvataggio brano={brano} ritmo={ritmo} onRicaricato={(b) => invia({ tipo: 'brano/carica', brano: b })} />

      <div className="piede">
        <Libreria idCorrente={ritmo?.id ?? null} />
        <Modelli invia={invia} />
      </div>
    </main>
  );
}
