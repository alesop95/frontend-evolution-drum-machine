import { audioAttivato } from '../azioni/creatori.js';
import { AVANZA, AVVIA, COMMUTA_MUTO, COMMUTA_PASSO, FERMA } from '../azioni/tipi.js';

// Il browser concede l'audio dopo un gesto: queste azioni nascono sempre da un clic.
const GESTI = [AVVIA, FERMA, COMMUTA_PASSO, COMMUTA_MUTO];

export default function creaSuono(motore) {
  return (store) => (next) => (azione) => {
    if (GESTI.includes(azione.type) && motore.attiva()) store.dispatch(audioAttivato());

    const esito = next(azione);
    // Da qui getState() è lo stato nuovo: il suono segue ciò che il riduttore ha deciso.
    const { ritmo, trasporto } = store.getState();

    if (azione.type === COMMUTA_PASSO && ritmo.accesi[azione.indice]) {
      motore.suona(azione.indice);
    }
    if (azione.type === AVANZA && !ritmo.muto && ritmo.accesi[trasporto.passoAttivo]) {
      motore.suona(trasporto.passoAttivo);
    }
    return esito;
  };
}
