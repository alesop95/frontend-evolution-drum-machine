import { COMMUTA_MUTO, COMMUTA_PASSO } from '../azioni/tipi.js';
import { PASSI } from '../config.js';

const tuttiSpenti = () => Array(PASSI).fill(false);

export const statoIniziale = {
  accesi: tuttiSpenti().map((_, i) => i % 2 === 0),
  copia: null,
  muto: false,
};

export default function ritmo(stato = statoIniziale, azione) {
  switch (azione.type) {
    case COMMUTA_PASSO:
      return {
        ...stato,
        accesi: stato.accesi.map((v, i) => (i === azione.indice ? !v : v)),
      };
    case COMMUTA_MUTO:
      // Come nella tappa 0: il muto svuota i passi e ne tiene una copia da ripristinare.
      return stato.muto
        ? { accesi: stato.copia, copia: null, muto: false }
        : { accesi: tuttiSpenti(), copia: stato.accesi, muto: true };
    default:
      return stato;
  }
}
