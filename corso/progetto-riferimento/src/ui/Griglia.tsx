import { useCallback, useRef, useState, type Dispatch, type KeyboardEvent } from 'react';
import type { MotoreAudio } from '../audio/motore.ts';
import type { AzioneStoria } from '../dominio/storia.ts';
import { PASSI, type NomePattern, type Pattern, type Sequenza, type Voce } from '../dominio/tipi.ts';
import { usePassoCorrente } from '../ganci/useRiproduzione.ts';
import { RigaTraccia } from './RigaTraccia.tsx';

interface Props {
  tracce: Pattern;
  pattern: NomePattern;
  sequenza: Sequenza;
  motore: MotoreAudio;
  invia: Dispatch<AzioneStoria>;
  onAscolta: (voce: Voce, guadagno: number) => void;
}

/*
 * Novantasei bottoni sarebbero novantasei fermate di Tab. Il focus itinerante ne lascia una sola:
 * tabIndex vale 0 sulla cella corrente e -1 sulle altre, e dentro la griglia ci si muove con le frecce.
 */
export function Griglia({ tracce, pattern, sequenza, motore, invia, onAscolta }: Props) {
  const griglia = useRef<HTMLDivElement>(null);
  const [cella, setCella] = useState({ riga: 0, passo: 0 });

  const suFocus = useCallback((riga: number, passo: number) => setCella({ riga, passo }), []);

  const suTasto = (e: KeyboardEvent) => {
    // Le frecce sul cursore del volume devono continuare a muovere il volume.
    if (!(e.target instanceof HTMLElement) || e.target.dataset['passo'] === undefined) return;
    // Alt+Freccia sinistra è Indietro nel browser: le combinazioni non si intercettano.
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const { riga, passo } = cella;
    const meta = {
      ArrowRight: { riga, passo: Math.min(passo + 1, PASSI - 1) },
      ArrowLeft: { riga, passo: Math.max(passo - 1, 0) },
      ArrowDown: { riga: Math.min(riga + 1, tracce.length - 1), passo },
      ArrowUp: { riga: Math.max(riga - 1, 0), passo },
      Home: { riga, passo: 0 },
      End: { riga, passo: PASSI - 1 },
    }[e.key];
    if (!meta) return;
    e.preventDefault();
    const bottone = griglia.current
      ?.querySelector<HTMLElement>(`[data-riga="${meta.riga}"][data-passo="${meta.passo}"]`);
    bottone?.focus();
    // focus() non scorre se la cella si vede già in parte, e la colonna fissa può coprirne il resto.
    bottone?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  return (
    <section aria-labelledby="titolo-griglia">
      <h2 id="titolo-griglia">Sequenza</h2>
      <p className="nota" id="aiuto-griglia">
        Ogni clic porta il passo da spento ad acceso, ad accentato. Da tastiera: frecce per spostarsi,
        Invio o barra spaziatrice per cambiare.
      </p>
      <div className="scorrevole">
        <div
          ref={griglia} className="griglia" role="group"
          aria-label={`Passi del pattern ${pattern}`} aria-describedby="aiuto-griglia" onKeyDown={suTasto}
        >
          <Testina motore={motore} sequenza={sequenza} pattern={pattern} />
          {tracce.map((traccia, riga) => (
            <RigaTraccia
              key={traccia.voce}
              traccia={traccia}
              riga={riga}
              passoFocus={cella.riga === riga ? cella.passo : -1}
              invia={invia}
              onFocus={suFocus}
              onAscolta={onAscolta}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

/* L'unico componente iscritto al passo corrente: a ogni sedicesimo si ridisegna un solo elemento. */
function Testina({ motore, sequenza, pattern }: Pick<Props, 'motore' | 'sequenza' | 'pattern'>) {
  const passo = usePassoCorrente(motore, sequenza, pattern);
  if (passo < 0) return null;
  return <div className="testina" data-testid="testina" data-testina={passo} aria-hidden="true" style={{ gridColumn: `${passo + 2} / ${passo + 3}` }} />;
}
