import { useCallback, useEffect, useLayoutEffect, useReducer, useState } from 'react';
import type { MotoreAudio } from '../audio/motore.ts';
import { caricaBrano, salvaBrano } from '../dominio/archivio.ts';
import { nuovaStoria, riduciStoria } from '../dominio/storia.ts';
import type { Brano, Voce } from '../dominio/tipi.ts';
import { useInRiproduzione } from '../ganci/useRiproduzione.ts';
import { Griglia } from './Griglia.tsx';
import { Modelli } from './Modelli.tsx';
import { Oscilloscopio } from './Oscilloscopio.tsx';
import { Trasporto } from './Trasporto.tsx';

interface Props {
  motore: MotoreAudio;
  /* Nome sotto cui l'archivio conserva la versione dell'utente. */
  ritmo: string;
  branoIniziale: Brano;
}

export function App({ motore, ritmo, branoIniziale }: Props) {
  const [storia, invia] = useReducer(riduciStoria, branoIniziale, nuovaStoria);
  const [errore, setErrore] = useState<string | null>(null);
  const inRiproduzione = useInRiproduzione(motore);
  const brano = storia.presente;

  // Dopo l'hydration, mai durante il render: l'HTML della build contiene il ritmo di partenza, e il primo
  // render nel browser deve dare lo stesso albero. Effetto di layout, così precede il primo tocco: dopo,
  // 'apri' lo cancellerebbe. Si apre anche senza brano salvato, con tracce nuove: i cursori mossi prima
  // dell'hydration tornano al valore del brano solo se la loro riga viene disegnata di nuovo.
  useLayoutEffect(() => {
    const brano = caricaBrano(ritmo) ?? branoIniziale;
    invia({ tipo: 'apri', brano: { ...brano, tracce: brano.tracce.map((t) => ({ ...t })) } });
  }, [ritmo, branoIniziale]);

  useEffect(() => motore.aggiorna(brano), [motore, brano]);

  // Una storia senza passato né futuro è una pagina appena aperta: salvarla sostituirebbe il brano
  // dell'utente prima ancora di averlo letto. Tornati all'inizio con Annulla il futuro c'è, e si salva.
  const modificato = storia.passato.length > 0 || storia.futuro.length > 0;
  useEffect(() => {
    if (modificato) salvaBrano(ritmo, brano);
  }, [ritmo, brano, modificato]);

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
    <>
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
    </>
  );
}
