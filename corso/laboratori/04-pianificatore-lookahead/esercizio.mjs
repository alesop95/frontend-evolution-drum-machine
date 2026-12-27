/*
  Laboratorio 04 - Un pianificatore puro.

  Lo stato della riproduzione è un oggetto semplice:
    {
      origine: 10,      // istante, in secondi di clock audio, in cui cade lo step assoluto 0
      bpm: 120,         // semiminime al minuto
      swing: 0.5,       // quota della coppia di sedicesimi presa dal primo, fra 0.5 e 0.75
      passi: [true, false, ...]   // il pattern, di lunghezza qualsiasi
    }
  Lo step assoluto k cresce sempre; la casella del pattern è k modulo passi.length.
  Niente orologi, timer o variabili di modulo: il tempo arriva come argomento.
*/

/** Esercizio 1. Durata in secondi di un sedicesimo: quattro stanno in una semiminima. */
export function durataSedicesimo(bpm) {
  // DA COMPLETARE
  return NaN;
}

/**
 * Esercizio 2. Istante dello step assoluto k (k >= 0).
 * Gli step pari cadono sulla griglia. Quelli dispari cadono quando è trascorsa
 * la quota `swing` della coppia, che dura due sedicesimi.
 * Calcola dal punto di origine, senza sommare step per step.
 */
export function tempoDelloStep(stato, k) {
  // DA COMPLETARE
  return NaN;
}

/**
 * Esercizio 3. Eventi con istante in [da, a): `da` incluso, `a` escluso.
 * Restituisce { step: k, casella: k % passi.length, tempo } in ordine di tempo,
 * solo per le caselle accese. Prima dell'origine non c'è nessun evento.
 * Due finestre consecutive [x, y) e [y, z) non devono né ripetere né perdere eventi,
 * anche quando y coincide con l'istante di uno step.
 */
export function pianifica(stato, da, a) {
  // DA COMPLETARE
  return [];
}

/**
 * Esercizio 4. Nuovo stato con un altro bpm, senza salti di posizione.
 * `orizzonte` è la fine dell'ultima finestra pianificata: tutto ciò che viene
 * prima è già stato consegnato, tutto ciò che viene dopo va ricalcolato.
 * La posizione musicale nell'orizzonte deve restare la stessa. Lo stato
 * ricevuto non si modifica.
 * Uno step che cade proprio sull'orizzonte non è ancora stato consegnato:
 * attenzione agli arrotondamenti, che possono portarlo appena prima. E possono portare
 * appena dopo uno step già consegnato, che uscirebbe due volte.
 */
export function cambiaTempo(stato, orizzonte, bpm) {
  // DA COMPLETARE
  return stato;
}
