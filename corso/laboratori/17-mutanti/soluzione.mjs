/* Laboratorio 17 - soluzione */
import assert from 'node:assert/strict';

export const creaBrano = (modifiche = {}) => ({
  bpm: 120,
  swing: 0,
  tracce: [
    { voce: 'kick', passi: [2, ...Array(15).fill(0)], volume: 0.8, muta: false },
    { voce: 'hat', passi: [0, 1, 1, ...Array(13).fill(0)], volume: 0.5, muta: false },
  ],
  ...modifiche,
});

const INIZIO = { passo: 0, tempo: 0 };
const vicino = (reale, atteso) =>
  assert.ok(Math.abs(reale - atteso) < 1e-9, `atteso ${atteso}, ottenuto ${reale}`);
const tempi = (passi, attesi) => {
  assert.equal(passi.length, attesi.length);
  passi.forEach((p, i) => vicino(p.tempo, attesi[i]));
};

function congela(valore) {
  if (typeof valore === 'object' && valore !== null) {
    Object.values(valore).forEach(congela);
    Object.freeze(valore);
  }
  return valore;
}

export const casi = [
  {
    nome: 'finestre consecutive coprono due giri senza ripetere né perdere passi',
    prova(pianifica) {
      const visti = [];
      let cursore = INIZIO;
      // Gli orizzonti cadono sui passi: 0.125 è una frazione binaria esatta.
      for (let k = 0; k < 32; k++) {
        const esito = pianifica(creaBrano(), cursore, k * 0.125, (k + 1) * 0.125);
        cursore = esito.cursore;
        visti.push(...esito.passi);
      }
      assert.deepEqual(visti.map((p) => p.passo), Array.from({ length: 32 }, (_, i) => i % 16));
      tempi(visti, Array.from({ length: 32 }, (_, i) => i * 0.125));
    },
  },
  {
    nome: 'lo swing sposta i soli dispari e non si accumula',
    prova(pianifica) {
      const { passi } = pianifica(creaBrano({ swing: 0.5 }), INIZIO, 0, 0.5);
      tempi(passi, [0, 0.1875, 0.25, 0.4375]);
      vicino(passi[1].colpi[0].tempo, 0.1875);
    },
  },
  {
    nome: 'dopo una sospensione salta gli arretrati e resta in griglia',
    prova(pianifica) {
      const { passi, cursore } = pianifica(creaBrano(), INIZIO, 1.01, 1.2);
      assert.deepEqual(passi.map((p) => p.passo), [9]);
      tempi(passi, [1.125]);
      assert.equal(cursore.passo, 10);
      vicino(cursore.tempo, 1.25);
    },
  },
  {
    nome: 'il guadagno unisce accento e volume',
    prova(pianifica) {
      const { passi } = pianifica(creaBrano(), INIZIO, 0, 0.2);
      assert.deepEqual(passi.map((p) => p.colpi.map((c) => c.voce)), [['kick'], ['hat']]);
      vicino(passi[0].colpi[0].guadagno, 0.8);
      vicino(passi[1].colpi[0].guadagno, 0.325);
    },
  },
  {
    nome: 'una traccia muta tace, le altre no',
    prova(pianifica) {
      const brano = creaBrano();
      brano.tracce[0].muta = true;
      const { passi } = pianifica(brano, INIZIO, 0, 0.2);
      assert.deepEqual(passi.map((p) => p.colpi.length), [0, 1]);
    },
  },
  {
    nome: 'non scrive su ciò che riceve',
    prova(pianifica) {
      pianifica(congela(creaBrano()), congela({ ...INIZIO }), 0, 0.5);
    },
  },
];
