import { useCallback, useEffect, useReducer, useState } from 'react';
import type { MotoreAudio } from '../audio/motore.ts';
import { salvaBrano } from '../dominio/archivio.ts';
import type { Lettura } from '../dominio/codifica.ts';
import { indirizzoMostra, leggiIndirizzo, scriviIndirizzo, togliRitmoDaIndirizzo } from '../dominio/indirizzo.ts';
import { nuovaStoria, riduciStoria, type Storia } from '../dominio/storia.ts';
import type { Brano, Voce } from '../dominio/tipi.ts';
import { useInRiproduzione } from '../ganci/useRiproduzione.ts';
import { Condividi } from './Condividi.tsx';
import { Esporta } from './Esporta.tsx';
import { Griglia } from './Griglia.tsx';
import { Modelli } from './Modelli.tsx';
import { Oscilloscopio } from './Oscilloscopio.tsx';
import { Sequenza } from './Sequenza.tsx';
import { Suona } from './Suona.tsx';
import { Trasporto } from './Trasporto.tsx';

interface Props {
  motore: MotoreAudio;
  branoIniziale: Brano;
  /* Che cosa si è letto nell'indirizzo, se conteneva un ritmo. */
  condiviso?: Lettura | null;
}

/* Il ritmo condiviso entra come un ritmo di partenza qualunque: è già annullabile. */
function apriStoria(brano: Brano, condiviso: Lettura | null): Storia {
  const storia = nuovaStoria(brano);
  if (!condiviso || 'errore' in condiviso) return storia;
  return riduciStoria(storia, { tipo: 'brano/carica', brano: condiviso.brano });
}

export function App({ motore, branoIniziale, condiviso = null }: Props) {
  const [storia, invia] = useReducer(riduciStoria, branoIniziale, (brano) => apriStoria(brano, condiviso));
  const [lettura, setLettura] = useState(condiviso);
  /* I ritmi arrivati da un indirizzo: ci si torna anche con Annulla e Ripeti, quando l'indirizzo ne mostra un altro. */
  const [altrui] = useState(() => new WeakSet<Brano>(condiviso && 'brano' in condiviso ? [condiviso.brano] : []));
  const [errore, setErrore] = useState<string | null>(null);
  const inRiproduzione = useInRiproduzione(motore);
  const { presente: brano, pattern } = storia;
  const precedente = storia.passato.at(-1);

  // Effetto perché sincronizza due sistemi esterni a React, il motore e l'archivio.
  useEffect(() => {
    motore.aggiorna(brano);
    // Un ritmo aperto da un indirizzo e non ancora toccato è di chi l'ha mandato: quello salvato resta.
    if (altrui.has(brano)) return scriviIndirizzo(brano);
    if (indirizzoMostra(brano)) return;
    // Toccato: da qui è proprio, e Annulla che ci torna deve salvarlo come ogni altro passo.
    if (precedente) altrui.delete(precedente);
    salvaBrano(brano);
    togliRitmoDaIndirizzo();
  }, [motore, brano, precedente, altrui]);

  // Incollare un indirizzo che differisce solo dopo # non ricarica la pagina: arriva questo evento.
  useEffect(() => {
    const leggi = () => {
      const nuova = leggiIndirizzo();
      setLettura(nuova);
      if (!nuova || 'errore' in nuova) return;
      altrui.add(nuova.brano);
      invia({ tipo: 'brano/carica', brano: nuova.brano });
    };
    window.addEventListener('hashchange', leggi);
    return () => window.removeEventListener('hashchange', leggi);
  }, [altrui]);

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
        {lettura && 'errore' in lettura && (
          <p className="errore" role="alert">
            L'indirizzo che hai aperto conteneva un ritmo illeggibile: {lettura.errore}. È rimasto il tuo.
          </p>
        )}
        {lettura && 'brano' in lettura && lettura.brano === brano && (
          <p className="nota" role="status">Hai aperto un ritmo condiviso. Con Annulla torni al tuo.</p>
        )}

        <Griglia
          tracce={brano.pattern[pattern]} pattern={pattern} sequenza={brano.sequenza}
          motore={motore} invia={invia} onAscolta={ascolta}
        />
        <Oscilloscopio motore={motore} attivo={inRiproduzione} />
      </div>

      <div className="piede">
        <Modelli invia={invia} />
        <Sequenza sequenza={brano.sequenza} pattern={pattern} motore={motore} invia={invia} />
        <Suona
          brano={brano} pattern={pattern} motore={motore} inRiproduzione={inRiproduzione}
          invia={invia} onAscolta={ascolta}
        />
        <section aria-labelledby="titolo-uscite">
          <h2 id="titolo-uscite">Condividi ed esporta</h2>
          <Condividi brano={brano} />
          <Esporta brano={brano} />
        </section>
      </div>
    </main>
  );
}
