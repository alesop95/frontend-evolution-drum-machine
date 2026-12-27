import { useId, type Dispatch } from 'react';
import type { AzioneStoria } from '../dominio/storia.ts';
import { BPM_MAX, BPM_MIN, SWING_MAX } from '../dominio/tipi.ts';

interface Props {
  bpm: number;
  swing: number;
  inRiproduzione: boolean;
  annullabile: boolean;
  ripetibile: boolean;
  invia: Dispatch<AzioneStoria>;
  onAlterna: () => void;
}

export function Trasporto(p: Props) {
  return (
    <section className="trasporto" aria-label="Trasporto">
      <button type="button" className="primario" data-attivo={p.inRiproduzione} onClick={p.onAlterna}>
        {p.inRiproduzione ? 'Ferma' : 'Avvia'}
      </button>

      <Cursore
        etichetta="Tempo" valore={p.bpm} min={BPM_MIN} max={BPM_MAX} passo={1}
        testo={`${p.bpm} bpm`}
        onCambia={(bpm) => p.invia({ tipo: 'brano/bpm', bpm })}
        onFine={() => p.invia({ tipo: 'gesto/fine', gesto: 'brano/bpm' })}
      />
      <Cursore
        etichetta="Swing" valore={p.swing} min={0} max={SWING_MAX} passo={0.01}
        testo={`${Math.round(p.swing * 100)}%`}
        onCambia={(swing) => p.invia({ tipo: 'brano/swing', swing })}
        onFine={() => p.invia({ tipo: 'gesto/fine', gesto: 'brano/swing' })}
      />

      {/* aria-disabled e non disabled: un bottone che si disabilita da premuto fa cadere il focus su body. */}
      <div className="gruppo">
        <button type="button" aria-disabled={!p.annullabile} onClick={() => p.invia({ tipo: 'annulla' })}>Annulla</button>
        <button type="button" aria-disabled={!p.ripetibile} onClick={() => p.invia({ tipo: 'ripeti' })}>Ripeti</button>
        <button type="button" onClick={() => p.invia({ tipo: 'brano/svuota' })}>Svuota tutto</button>
      </div>
    </section>
  );
}

function Cursore({ etichetta, valore, min, max, passo, testo, onCambia, onFine }: {
  etichetta: string; valore: number; min: number; max: number; passo: number; testo: string;
  onCambia: (valore: number) => void;
  onFine: () => void;
}) {
  const id = useId();
  return (
    <div className="cursore">
      <label htmlFor={id}>{etichetta}</label>
      <input
        id={id} type="range" min={min} max={max} step={passo} value={valore} aria-valuetext={testo}
        onChange={(e) => onCambia(e.currentTarget.valueAsNumber)}
        onPointerUp={onFine}
        onBlur={onFine}
      />
      <output htmlFor={id}>{testo}</output>
    </div>
  );
}
