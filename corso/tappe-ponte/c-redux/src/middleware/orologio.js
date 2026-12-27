import { avanza } from '../azioni/creatori.js';
import { AVVIA, FERMA, IMPOSTA_BPM } from '../azioni/tipi.js';

export default function creaOrologio() {
  let timer = null;

  return (store) => (next) => (azione) => {
    const esito = next(azione);
    if (![AVVIA, FERMA, IMPOSTA_BPM].includes(azione.type)) return esito;

    clearInterval(timer);
    const { suona, bpm } = store.getState().trasporto;
    timer = suona
      ? setInterval(() => store.dispatch(avanza()), Math.round(60000 / bpm))
      : null;
    return esito;
  };
}
