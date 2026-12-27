import { useRef, type Dispatch } from 'react';
import type { MotoreAudio } from '../audio/motore.ts';
import type { AzioneStoria } from '../dominio/storia.ts';
import { NOMI_PATTERN, SEQUENZA_MAX, type NomePattern, type Sequenza as Catena } from '../dominio/tipi.ts';
import { usePosizioneCorrente } from '../ganci/useRiproduzione.ts';

interface Props {
  sequenza: Catena;
  pattern: NomePattern;
  motore: MotoreAudio;
  invia: Dispatch<AzioneStoria>;
}

export function Sequenza({ sequenza, pattern, motore, invia }: Props) {
  const lista = useRef<HTMLOListElement>(null);
  const inAscolto = usePosizioneCorrente(motore);
  const sola = sequenza.length === 1;
  const piena = sequenza.length === SEQUENZA_MAX;

  const togli = (posizione: number) => {
    // I bottoni si riusano per posizione, quindi sparisce sempre l'ultimo: se ha il focus lo si sposta prima.
    if (!sola && posizione === sequenza.length - 1) lista.current?.querySelectorAll('button')[posizione - 1]?.focus();
    invia({ tipo: 'sequenza/togli', posizione });
  };

  return (
    <section aria-labelledby="titolo-pattern">
      <h2 id="titolo-pattern">Pattern</h2>
      <div className="uscita">
        <div className="gruppo">
          {NOMI_PATTERN.map((nome) => (
            <button
              key={nome} type="button" aria-pressed={nome === pattern} aria-label={`Modifica il pattern ${nome}`}
              onClick={() => invia({ tipo: 'pattern/mostra', pattern: nome })}
            >
              {nome}
            </button>
          ))}
          <button type="button" aria-disabled={piena} onClick={() => invia({ tipo: 'sequenza/aggiungi', pattern })}>
            Accoda {pattern}
          </button>
        </div>
        <ol ref={lista} className="gruppo catena" aria-label="Sequenza dei pattern">
          {sequenza.map((nome, posizione) => (
            <li key={posizione}>
              <button
                type="button" aria-disabled={sola} aria-current={posizione === inAscolto ? 'true' : undefined}
                aria-label={`Togli ${nome} dalla posizione ${posizione + 1}`} onClick={() => togli(posizione)}
              >
                {nome}
              </button>
            </li>
          ))}
        </ol>
        <p className="nota" role="status">
          La griglia mostra il pattern {pattern}. Si suona {sequenza.join(' ')}.
          {!sequenza.includes(pattern) && ` ${pattern} non è nella sequenza: per sentirlo, accodalo.`}
          {piena && ' La sequenza è piena.'}
        </p>
        <p className="nota">Premi un elemento della sequenza per toglierlo: l'ultimo rimasto resta.</p>
      </div>
    </section>
  );
}
