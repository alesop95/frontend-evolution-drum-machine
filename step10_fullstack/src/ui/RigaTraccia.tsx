import { memo, type Dispatch } from 'react';
import { PASSI_PER_BATTITO, type Azione, type Traccia, type Voce } from '../dominio/tipi.ts';
import { NOMI, NOMI_INTENSITA } from './nomi.ts';

interface Props {
  traccia: Traccia;
  riga: number;
  passoFocus: number;
  invia: Dispatch<Azione>;
  onFocus: (riga: number, passo: number) => void;
  onAscolta: (voce: Voce, guadagno: number) => void;
}

/*
 * memo confronta le props una per una. Funziona perché il riduttore conserva l'identità delle tracce
 * non toccate e perché invia, onFocus e onAscolta sono stabili: ne basta una nuova per annullarlo.
 */
export const RigaTraccia = memo(function RigaTraccia({
  traccia, riga, passoFocus, invia, onFocus, onAscolta,
}: Props) {
  const { voce, passi, volume, muta } = traccia;
  const nome = NOMI[voce];

  return (
    <div className="riga" role="group" aria-label={nome} data-muta={muta}>
      <div className="comandi">
        <span className="spia" aria-hidden="true" />
        <span className="nome">{nome}</span>
        <button
          type="button" className="muto" aria-pressed={muta} aria-label={`Silenzia ${nome}`}
          onClick={() => invia({ tipo: 'traccia/muta', voce })}
        >
          M
        </button>
        <span className="manopola" aria-hidden="true" style={{ rotate: `${volume * 270 - 135}deg` }} />
        <input
          type="range" min={0} max={1} step={0.01} value={volume}
          aria-label={`Volume ${nome}`} aria-valuetext={`${Math.round(volume * 100)}%`}
          onChange={(e) => invia({ tipo: 'traccia/volume', voce, volume: e.currentTarget.valueAsNumber })}
        />
      </div>
      {passi.map((intensita, passo) => (
        <button
          key={passo}
          type="button"
          className="passo"
          data-riga={riga}
          data-passo={passo}
          data-intensita={intensita}
          data-battito={passo % PASSI_PER_BATTITO === 0}
          tabIndex={passo === passoFocus ? 0 : -1}
          aria-label={`${nome}, passo ${passo + 1}, ${NOMI_INTENSITA[intensita]}`}
          onFocus={() => onFocus(riga, passo)}
          onClick={() => {
            invia({ tipo: 'passo/cicla', voce, passo });
            // Il suono è un effetto: sta nel gestore dell'evento, mai dentro il riduttore.
            if (intensita !== 2) onAscolta(voce, volume * (intensita === 0 ? 0.65 : 1));
          }}
        />
      ))}
    </div>
  );
});
