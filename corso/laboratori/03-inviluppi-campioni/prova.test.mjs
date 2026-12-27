import test from 'node:test';
import assert from 'node:assert/strict';

const { rampaLineare, rampaEsponenziale, valoreAutomazione, generaOscillatore } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

const vicino = (reale, atteso, tolleranza = 1e-9) =>
  assert.ok(Math.abs(reale - atteso) <= tolleranza, `atteso ${atteso}, ottenuto ${reale}`);

// Gli inviluppi del kick di step0_vanilla/script.js, con now = 0.
const FREQUENZA_KICK = [
  { tipo: 'imposta', valore: 150, tempo: 0 },
  { tipo: 'esponenziale', valore: 50, tempo: 0.15 },
];
const GUADAGNO_KICK = [
  { tipo: 'imposta', valore: 0, tempo: 0 },
  { tipo: 'lineare', valore: 0.9, tempo: 0.005 },
  { tipo: 'esponenziale', valore: 0.001, tempo: 0.35 },
];

test('1. rampa lineare: estremi, metà, discesa', () => {
  vicino(rampaLineare(0, 0, 0.9, 0.005, 0), 0);
  vicino(rampaLineare(0, 0, 0.9, 0.005, 0.0025), 0.45);
  vicino(rampaLineare(1, 2, 0, 4, 3.5), 0.25);
});

test('2. rampa esponenziale: a metà tempo sta la media geometrica', () => {
  vicino(rampaEsponenziale(150, 0, 50, 0.15, 0), 150);
  vicino(rampaEsponenziale(150, 0, 50, 0.15, 0.075), Math.sqrt(150 * 50));
  vicino(rampaEsponenziale(-1, 0, -4, 1, 0.5), -2);
});

test('2. rampa esponenziale: zero come arrivo e come partenza', () => {
  assert.throws(() => rampaEsponenziale(1, 0, 0, 1, 0.5), RangeError);
  assert.equal(rampaEsponenziale(0, 0, 1, 1, 0.99), 0);
  assert.equal(rampaEsponenziale(0, 0, 1, 1, 1), 1);
  assert.equal(rampaEsponenziale(-1, 0, 1, 1, 0.5), -1);
});

test('3. automazione del guadagno del kick', () => {
  vicino(valoreAutomazione(GUADAGNO_KICK, 0.0025), 0.45);
  vicino(valoreAutomazione(GUADAGNO_KICK, 0.005), 0.9);
  vicino(valoreAutomazione(GUADAGNO_KICK, 0.1775), Math.sqrt(0.9 * 0.001));
  vicino(valoreAutomazione(GUADAGNO_KICK, 0.4), 0.001);
});

test('3. automazione: prima del primo evento, tratti fermi, eventi simultanei', () => {
  const eventi = [
    { tipo: 'imposta', valore: 0.2, tempo: 1 },
    { tipo: 'imposta', valore: 0.8, tempo: 2 },
    { tipo: 'imposta', valore: 0.5, tempo: 2 },
  ];
  assert.equal(valoreAutomazione(eventi, 0.5), 1);
  assert.equal(valoreAutomazione(eventi, 0.5, 0), 0);
  assert.equal(valoreAutomazione(eventi, 1.9), 0.2);
  assert.equal(valoreAutomazione(eventi, 2), 0.5);
});

test('4. sinusoide a frequenza costante', () => {
  const uno = [{ tipo: 'imposta', valore: 1, tempo: 0 }];
  const a = generaOscillatore({ frequenza: [{ tipo: 'imposta', valore: 1000, tempo: 0 }], guadagno: uno, durata: 0.01, sampleRate: 8000 });
  assert.ok(a instanceof Float32Array);
  assert.equal(a.length, 80);
  for (let n = 0; n < 80; n++) vicino(a[n], Math.sin((2 * Math.PI * n) / 8), 1e-6);
});

test('4. kick: la fase è un integrale, quindi in 150 ms passano quasi 14 cicli', () => {
  const sampleRate = 48000;
  const uno = [{ tipo: 'imposta', valore: 1, tempo: 0 }];
  const s = generaOscillatore({ frequenza: FREQUENZA_KICK, guadagno: uno, durata: 0.15, sampleRate });
  let cicli = 0;
  for (let n = 1; n < s.length; n++) if (s[n - 1] < 0 && s[n] >= 0) cicli += 1;
  // Integrale: 0.15 * (150 - 50) / ln(3) = 13.65 cicli, quindi 13 ritorni a zero in salita.
  assert.equal(cicli, 13);
});

test('4. kick: l\'attacco parte da zero e la coda è quasi muta', () => {
  const s = generaOscillatore({ frequenza: FREQUENZA_KICK, guadagno: GUADAGNO_KICK, durata: 0.4, sampleRate: 48000 });
  assert.equal(s.length, 19200);
  assert.equal(s[0], 0);
  const picco = s.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  assert.ok(picco > 0.7 && picco <= 0.9, `picco ${picco}`);
  assert.ok(s.slice(16800).every((x) => Math.abs(x) <= 0.0010001));
});
