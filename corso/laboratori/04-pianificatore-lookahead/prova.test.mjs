import test from 'node:test';
import assert from 'node:assert/strict';

const { durataSedicesimo, tempoDelloStep, pianifica, cambiaTempo } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

const vicino = (reale, atteso, tolleranza = 1e-9) =>
  assert.ok(Math.abs(reale - atteso) <= tolleranza, `atteso ${atteso}, ottenuto ${reale}`);

const TUTTI = Array(16).fill(true);
const stato = (altro = {}) => ({ origine: 0, bpm: 120, swing: 0.5, passi: TUTTI, ...altro });

test('1. durata del sedicesimo', () => {
  vicino(durataSedicesimo(120), 0.125);
  vicino(durataSedicesimo(60), 0.25);
  // Sedici sedicesimi a 120 BPM sono una battuta di 4/4: due secondi.
  vicino(durataSedicesimo(120) * 16, 2);
});

test('2. tempo dello step, dritto e con swing', () => {
  vicino(tempoDelloStep(stato({ origine: 10 }), 0), 10);
  vicino(tempoDelloStep(stato({ origine: 10 }), 5), 10.625);
  const terzinato = stato({ swing: 2 / 3 });
  vicino(tempoDelloStep(terzinato, 1), 0.25 * (2 / 3));
  vicino(tempoDelloStep(terzinato, 2), 0.25);
  vicino(tempoDelloStep(stato({ swing: 0.75 }), 3), 0.25 + 0.1875);
});

test('3. estremo sinistro incluso, destro escluso', () => {
  assert.deepEqual(pianifica(stato(), 0, 0.125).map((e) => e.step), [0]);
  assert.deepEqual(pianifica(stato(), 0.125, 0.25).map((e) => e.step), [1]);
  assert.deepEqual(pianifica(stato(), 0.01, 0.11), []);
  assert.deepEqual(pianifica(stato({ origine: 5 }), 0, 5), []);
});

test('3. solo le caselle accese, con il giro del pattern', () => {
  const passi = Array.from({ length: 16 }, (_, i) => i === 0 || i === 6);
  const eventi = pianifica(stato({ passi }), 0, 4);
  assert.deepEqual(eventi.map((e) => [e.step, e.casella]), [[0, 0], [6, 6], [16, 0], [22, 6]]);
  vicino(eventi[3].tempo, 2.75);
  // Il pattern può avere un'altra lunghezza, anche dispari: lo swing segue lo step, non la casella.
  const tre = pianifica(stato({ swing: 0.6, passi: [true, false, false] }), 0, 1.2);
  assert.deepEqual(tre.map((e) => [e.step, e.casella]), [[0, 0], [3, 0], [6, 0], [9, 0]]);
  vicino(tre[1].tempo, 0.4);
});

test('3. finestre irregolari: né duplicati né buchi', () => {
  for (const swing of [0.5, 0.58, 2 / 3, 0.75]) {
    for (const bpm of [61, 97, 120, 133, 200]) {
      const s = stato({ swing, bpm, origine: 0.3 });
      const visti = [];
      let da = 0;
      let i = 0;
      while (da < 60) {
        // Ampiezze fra 7 e 107 ms, deterministiche, come da un timer che trema.
        const a = da + 0.007 + ((i++ * 37) % 101) / 1000;
        visti.push(...pianifica(s, da, a).map((e) => e.step));
        da = a;
      }
      assert.ok(visti.length > 200);
      assert.deepEqual(visti, visti.map((_, n) => n), `swing ${swing}, bpm ${bpm}`);
    }
  }
});

test('3. confini esattamente sugli step', () => {
  const s = stato({ bpm: 133, swing: 0.62, origine: 0.1 });
  const visti = [];
  for (let k = 0; k < 500; k++) {
    visti.push(...pianifica(s, tempoDelloStep(s, k), tempoDelloStep(s, k + 1)).map((e) => e.step));
  }
  assert.equal(visti.length, 500);
  assert.deepEqual(visti, visti.map((_, n) => n));
});

test('4. cambio di tempo: la posizione nell\'orizzonte non salta', () => {
  const prima = stato();
  const copia = structuredClone(prima);
  // A 120 BPM, dopo 1 s sono passati 8 step; a 60 BPM il decimo cade a 1 + 2 * 0.25.
  const dopo = cambiaTempo(prima, 1, 60);
  assert.equal(dopo.bpm, 60);
  vicino(tempoDelloStep(dopo, 8), 1);
  vicino(tempoDelloStep(dopo, 10), 1.5);
  assert.deepEqual(prima, copia);
});

test('4. uno step esattamente sull\'orizzonte non si perde e non si ripete', () => {
  for (const swing of [0.5, 0.6, 2 / 3]) {
    for (const bpm of [61, 97, 120, 133, 199]) {
      for (const altro of [60, 90, 121, 200]) {
        for (let k = 1; k < 40; k++) {
          const s = stato({ swing, bpm, origine: 0.3 });
          const y = tempoDelloStep(s, k);
          const prima = pianifica(s, 0, y).map((e) => e.step);
          const dopo = pianifica(cambiaTempo(s, y, altro), y, y + 1).map((e) => e.step);
          assert.equal(prima.at(-1), k - 1);
          assert.equal(dopo[0], k, `swing ${swing}, da ${bpm} a ${altro} bpm, step ${k}`);
        }
      }
    }
  }
});

test('4. uno step consegnato un\'inezia prima dell\'orizzonte non si ripete', () => {
  // Quaranta finestre da 25 ms sommate fanno 1.0000000000000004: lo step a 1 s è già uscito.
  let y = 0;
  for (let i = 0; i < 40; i++) y += 0.025;
  const s = stato({ bpm: 60 });
  assert.equal(pianifica(s, 0, y).at(-1).step, 4);
  for (let altro = 40; altro <= 240; altro++) {
    assert.equal(pianifica(cambiaTempo(s, y, altro), y, y + 2)[0].step, 5, `a ${altro} bpm`);
  }
});

test('4. cambi di tempo ripetuti fra finestre: la sequenza resta intera', () => {
  let s = stato({ swing: 0.6 });
  const visti = [];
  let da = 0;
  for (let i = 0; i < 800; i++) {
    const a = da + 0.0251;
    visti.push(...pianifica(s, da, a));
    da = a;
    if (i % 3 === 0) s = cambiaTempo(s, da, 60 + ((i * 7) % 140));
  }
  assert.ok(visti.length > 100);
  assert.deepEqual(visti.map((e) => e.step), visti.map((_, n) => n));
  for (let n = 1; n < visti.length; n++) assert.ok(visti[n].tempo > visti[n - 1].tempo);
});
