/*
  Laboratorio 17 - Trovare i mutanti.

  Stavolta il codice è già scritto e tu scrivi le prove. Le implementazioni di `pianifica`
  sono tredici: due sono corrette ma scritte in modo diverso, undici hanno un guasto ciascuna.

  pianifica(brano, cursore, adesso, orizzonte) -> { passi, cursore }
    brano    { bpm, swing, tracce: [{ voce, passi: [16 valori 0 | 1 | 2], volume, muta }] }
    cursore  { passo, tempo }: prossimo passo e suo istante sulla griglia dritta, in secondi
    passi    [{ passo, tempo, colpi: [{ voce, tempo, guadagno }] }]

  Il contratto:
  - un passo dura 60 / bpm / 4 secondi e dopo il 15 si riparte da 0;
  - si restituiscono i passi con istante di griglia < orizzonte, anche se senza colpi;
  - i passi dispari ritardano di swing * durata; la griglia non si sposta;
  - un passo il cui istante effettivo è già trascorso (< adesso) si salta, ma il cursore avanza;
  - guadagno = volume * 0.65 per l'intensità 1, volume * 1 per la 2; le tracce mute tacciono;
  - brano e cursore ricevuti non cambiano.
  Gli istanti sono numeri in virgola mobile: due calcoli corretti possono differire di 1e-15.

  Esporta `casi`: un elenco di { nome, prova(pianifica) }. prova lancia un errore
  (con assert) se l'implementazione viola il contratto.
  La prova chiede che le due implementazioni corrette superino tutti i casi, che ogni
  mutante faccia fallire almeno un caso, e che nessun caso sia inutile.
*/
import assert from 'node:assert/strict';

/** Un brano da cui partire: cassa accentata sullo 0, piatto normale sui passi 1 e 2. */
export const creaBrano = (modifiche = {}) => ({
  bpm: 120,
  swing: 0,
  tracce: [
    { voce: 'kick', passi: [2, ...Array(15).fill(0)], volume: 0.8, muta: false },
    { voce: 'hat', passi: [0, 1, 1, ...Array(13).fill(0)], volume: 0.5, muta: false },
  ],
  ...modifiche,
});

export const casi = [
  {
    nome: 'restituisce un elenco di passi',
    prova(pianifica) {
      // Vera per tutte e tredici le implementazioni: non prova niente. Sostituiscila.
      const { passi } = pianifica(creaBrano(), { passo: 0, tempo: 0 }, 0, 0.12);
      assert.ok(Array.isArray(passi));
    },
  },
  // DA COMPLETARE
];
