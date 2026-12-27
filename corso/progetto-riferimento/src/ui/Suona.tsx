import { useState, type Dispatch } from 'react';
import type { MotoreAudio } from '../audio/motore.ts';
import { TASTI } from '../dominio/ingressi.ts';
import { VOCI, type Accento, type Azione, type Brano, type NomePattern, type Voce } from '../dominio/tipi.ts';
import { useMidi, type StatoMidi } from '../ganci/useMidi.ts';
import { useTastiera } from '../ganci/useTastiera.ts';
import { NOMI } from './nomi.ts';

interface Props {
  brano: Brano;
  /* Quello mostrato: dà il volume ai colpi quando non si registra. */
  pattern: NomePattern;
  motore: MotoreAudio;
  inRiproduzione: boolean;
  invia: Dispatch<Azione>;
  onAscolta: (voce: Voce, guadagno: number) => void;
}

export function Suona({ brano, pattern, motore, inRiproduzione, invia, onAscolta }: Props) {
  const [registra, setRegistra] = useState(false);
  const [tasti, setTasti] = useState(true);

  const suona = (voce: Voce, intensita: Accento, istante: number) => {
    // Si registra dove si sente, che può non essere il pattern mostrato.
    const posto = registra ? motore.passoVicino(istante) : null;
    const nome = (posto && brano.sequenza[posto.posizione]) ?? pattern;
    const volume = brano.pattern[nome].find((t) => t.voce === voce)?.volume ?? 0;
    onAscolta(voce, volume * (intensita === 1 ? 0.65 : 1));
    if (posto) invia({ tipo: 'passo/registra', pattern: nome, voce, passo: posto.passo, intensita });
  };
  useTastiera(tasti, (voce, istante) => suona(voce, 1, istante));
  const { stato, collega, scollega } = useMidi(suona);
  const collegato = stato.tipo === 'collegato';
  const fermo = stato.tipo === 'assente' || stato.tipo === 'in attesa';

  return (
    <section aria-labelledby="titolo-suona">
      <h2 id="titolo-suona">Suona dal vivo</h2>
      <div className="uscita">
        <div className="gruppo">
          <button type="button" aria-pressed={registra} onClick={() => setRegistra(!registra)}>Registra</button>
          <button type="button" aria-pressed={tasti} onClick={() => setTasti(!tasti)}>Suona con i tasti</button>
          <button type="button" aria-disabled={fermo} onClick={fermo ? undefined : collegato ? scollega : collega}>
            {collegato ? 'Scollega MIDI' : 'Collega MIDI'}
          </button>
        </div>
        <p className="nota">{VOCI.map((voce) => `${TASTI[voce]} ${NOMI[voce]}`).join(', ')}.</p>
        <p className="nota" role="status">
          {!registra
            ? 'Con Registra attivo ogni colpo si scrive nel passo più vicino.'
            : inRiproduzione ? 'Registrazione in corso.' : 'Registrazione pronta: premi Avvia e suona.'}
        </p>
        <p className="nota" role="status">{descrivi(stato)}</p>
      </div>
    </section>
  );
}

function descrivi(stato: StatoMidi): string {
  switch (stato.tipo) {
    case 'assente': return 'Questo browser, o questa pagina senza HTTPS, non offre il MIDI. I tasti funzionano lo stesso.';
    case 'spento': return 'Con un dispositivo MIDI il browser chiede il permesso quando premi Collega.';
    case 'in attesa': return 'In attesa del permesso del browser.';
    case 'negato': return 'Il permesso di usare il MIDI è stato negato. Si cambia nelle impostazioni del sito.';
    case 'guasto': return 'Il browser non è riuscito ad aprire il MIDI. I tasti funzionano lo stesso.';
    case 'collegato': return stato.dispositivi.length > 0
      ? `MIDI collegato: ${stato.dispositivi.join(', ')}.`
      : 'MIDI attivo, nessun dispositivo: collegane uno e comparirà qui.';
  }
}
