import test from 'node:test';
import assert from 'node:assert/strict';

const { riduci, nuovaStoria, riduciStoria, PROFONDITA } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

function congela(valore) {
  if (typeof valore === 'object' && valore !== null) {
    Object.values(valore).forEach(congela);
    Object.freeze(valore);
  }
  return valore;
}
const brano = congela({
  bpm: 120,
  tracce: ['kick', 'snare', 'hat'].map((voce) => ({ voce, passi: [0, 1, 2, 0], volume: 0.5 })),
});
const cicla = (voce, passo) => ({ tipo: 'passo/cicla', voce, passo });
const bpm = (valore) => ({ tipo: 'brano/bpm', bpm: valore });
const volume = (voce, valore) => ({ tipo: 'traccia/volume', voce, volume: valore });
const ANNULLA = { tipo: 'annulla' };
const RIPETI = { tipo: 'ripeti' };
const FINE = { tipo: 'gesto/fine' };
// Ogni stato intermedio viene congelato: chi scrive sul passato fallisce subito.
const applica = (azioni) => azioni.reduce((s, a) => congela(riduciStoria(s, a)), congela(nuovaStoria(brano)));

test('1. cicla il passo e lascia intatto il brano ricevuto', () => {
  let b = brano;
  for (const atteso of [1, 2, 0]) {
    b = congela(riduci(b, cicla('snare', 0)));
    assert.equal(b.tracce[1].passi[0], atteso);
  }
  assert.deepEqual(brano.tracce[1].passi, [0, 1, 2, 0]);
});

test('1. le tracce non toccate conservano l\'identità', () => {
  const dopo = riduci(brano, cicla('snare', 0));
  assert.notEqual(dopo, brano);
  assert.notEqual(dopo.tracce[1], brano.tracce[1]);
  assert.equal(dopo.tracce[0], brano.tracce[0]);
  assert.equal(dopo.tracce[2], brano.tracce[2]);
});

test('1. limiti e azioni senza effetto', () => {
  assert.equal(riduci(brano, bpm(133.6)).bpm, 134);
  assert.equal(riduci(brano, bpm(999)).bpm, 200);
  assert.equal(riduci(brano, volume('hat', -3)).tracce[2].volume, 0);
  for (const nulla of [bpm(120), bpm(120.2), volume('kick', 0.5), cicla('kick', 4), cicla('kick', -1), cicla('gong', 0)]) {
    assert.equal(riduci(brano, nulla), brano, JSON.stringify(nulla));
  }
  assert.throws(() => riduci(brano, { tipo: 'traccia/inverti', voce: 'kick' }));
});

test('2. annulla e ripeti percorrono gli stessi oggetti', () => {
  const s = applica([cicla('kick', 0), cicla('hat', 0)]);
  const indietro = [ANNULLA, ANNULLA].reduce(riduciStoria, s);
  assert.equal(indietro.presente, brano);
  const avanti = [RIPETI, RIPETI].reduce(riduciStoria, indietro);
  assert.equal(avanti.presente, s.presente);
  assert.equal(avanti.futuro.length, 0);
});

test('2. ai bordi e per le azioni senza effetto la storia resta la stessa', () => {
  const s = applica([]);
  assert.equal(riduciStoria(s, ANNULLA), s);
  assert.equal(riduciStoria(s, RIPETI), s);
  assert.equal(riduciStoria(s, bpm(120)), s);
  // Un'azione senza effetto non deve nemmeno cancellare il futuro.
  const annullata = applica([cicla('kick', 0), ANNULLA]);
  assert.equal(riduciStoria(annullata, bpm(120)).futuro.length, 1);
});

test('2. una modifica nuova cancella il futuro', () => {
  const s = applica([cicla('kick', 0), ANNULLA, cicla('hat', 0)]);
  assert.equal(s.futuro.length, 0);
  assert.equal(riduciStoria(s, RIPETI), s);
});

test('2. il passato ha una profondità massima e perde le voci vecchie', () => {
  const s = applica(Array.from({ length: PROFONDITA + 7 }, () => cicla('kick', 0)));
  assert.equal(s.passato.length, PROFONDITA);
  assert.notEqual(s.passato[0], brano);
});

test('3. un trascinamento vale una voce', () => {
  const s = applica([bpm(121), bpm(125), bpm(140)]);
  assert.equal(s.passato.length, 1);
  assert.equal(riduciStoria(s, ANNULLA).presente, brano);
});

test('3. la chiave distingue i cursori', () => {
  assert.equal(applica([volume('kick', 0.1), volume('kick', 0.2), volume('hat', 0.2)]).passato.length, 2);
  assert.equal(applica([bpm(130), cicla('kick', 0), bpm(140)]).passato.length, 3);
});

test('3. la fine del gesto separa due trascinamenti dello stesso cursore', () => {
  const s = applica([bpm(130), bpm(131), FINE, bpm(140), bpm(150)]);
  assert.equal(s.passato.length, 2);
  assert.equal(riduciStoria(s, ANNULLA).presente.bpm, 131);
  const chiusa = applica([bpm(130), FINE]);
  assert.equal(riduciStoria(chiusa, FINE), chiusa);
  // Alzare il dito dopo Annulla non deve far perdere Ripeti.
  assert.equal(applica([bpm(130), ANNULLA, FINE]).futuro.length, 1);
});

test('3. annulla chiude il gesto', () => {
  const s = applica([bpm(130), ANNULLA, bpm(140)]);
  assert.equal(s.passato.length, 1);
  assert.equal(riduciStoria(s, ANNULLA).presente.bpm, 120);
});
