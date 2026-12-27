// @ts-check

export const PASSI = 16;

/**
 * Il prossimo passo da consegnare e il suo istante, in secondi dell'orologio audio.
 * `fino` è la fine dell'ultima finestra: tutto ciò che viene prima è già stato consegnato.
 * @typedef {{ readonly passo: number, readonly tempo: number, readonly bpm: number, readonly fino: number }} Cursore
 * @typedef {{ readonly passo: number, readonly tempo: number }} Colpo
 */

/**
 * Colpi che cadono fra la finestra precedente e `adesso + finestra`, e cursore da cui ripartire.
 * Funzione pura: il tempo arriva come numero, quindi si prova senza audio e senza attese.
 * @param {Cursore} cursore
 * @param {{ adesso: number, finestra: number, bpm: number }} richiesta
 * @returns {{ colpi: Colpo[], cursore: Cursore }}
 */
export function pianifica(cursore, { adesso, finestra, bpm }) {
  const durata = 60 / bpm; // un passo per battito, come nella tappa 0
  const orizzonte = Math.max(cursore.fino, adesso + finestra);
  let { passo, tempo } = cursore;

  // Tempo cambiato: si scala solo l'attesa che resta. Il passo rimane dopo `fino`, quindi non si
  // ripete, e arriva subito al ritmo nuovo, quindi non lascia un vuoto lungo come il passo vecchio.
  if (bpm !== cursore.bpm) tempo = cursore.fino + (tempo - cursore.fino) * (cursore.bpm / bpm);

  // Passi scaduti (scheda sospesa, thread bloccato): si saltano sulla griglia, senza raffiche.
  if (tempo < adesso) {
    const persi = Math.ceil((adesso - tempo) / durata);
    passo = (passo + persi) % PASSI;
    tempo += persi * durata;
  }

  /** @type {Colpo[]} */
  const colpi = [];
  while (tempo < orizzonte) {
    colpi.push({ passo, tempo });
    passo = (passo + 1) % PASSI;
    tempo += durata;
  }
  return { colpi, cursore: { passo, tempo, bpm, fino: orizzonte } };
}
