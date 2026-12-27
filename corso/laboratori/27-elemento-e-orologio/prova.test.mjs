import test from 'node:test';
import assert from 'node:assert/strict';

const { StatoPassi, Vista, PASSI, pianifica } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

const vicino = (reale, atteso, tolleranza = 1e-9) =>
  assert.ok(Math.abs(reale - atteso) <= tolleranza, `atteso ${atteso}, ottenuto ${reale}`);

test('1. valori iniziali e istanze indipendenti', () => {
  const a = new StatoPassi(4);
  const b = new StatoPassi();
  assert.deepEqual(a.passi, [false, false, false, false]);
  assert.equal(b.passi.length, 16);
  assert.equal(a.bpm, 120);
  a.inverti(2);
  assert.equal(a.passi[2], true);
  assert.equal(b.passi[2], false);
});

test('1. ogni modifica si annuncia una volta, a stato già aggiornato', () => {
  const stato = new StatoPassi(4);
  const visti = [];
  stato.addEventListener('cambio', (e) => visti.push([e.detail, stato.passi[1], stato.bpm]));
  assert.equal(stato.inverti(1), true);
  assert.equal(stato.inverti(1), false);
  stato.bpm = 90;
  stato.bpm = 90;
  assert.deepEqual(visti, [
    [{ passo: 1, acceso: true }, true, 120],
    [{ passo: 1, acceso: false }, false, 120],
    [{ bpm: 90 }, false, 90],
  ]);
});

test('1. un passo inesistente è un errore, senza annuncio', () => {
  const stato = new StatoPassi(4);
  let annunci = 0;
  stato.addEventListener('cambio', () => annunci++);
  for (const i of [-1, 4, 1.5, NaN]) assert.throws(() => stato.inverti(i), RangeError, `indice ${i}`);
  assert.equal(annunci, 0);
  assert.equal(stato.passi.length, 4);
});

test('1. lo stato non si raggiunge da fuori', () => {
  const stato = new StatoPassi(4);
  stato.passi[0] = true;
  stato.passi.push(true);
  assert.deepEqual(stato.passi, [false, false, false, false]);
  // Il trattino basso è una convenzione: la proprietà resterebbe visibile. Un campo # no.
  const nostre = Reflect.ownKeys(stato).filter((k) => typeof k === 'string');
  assert.deepEqual(nostre, [], 'proprietà visibili sull\'istanza');
});

function banco() {
  const stato = new StatoPassi(4);
  const bottone = new EventTarget();
  const documento = new EventTarget();
  let disegni = 0;
  const vista = new Vista({ stato, bottone, documento, disegna: () => { disegni++; } });
  return {
    stato, vista,
    clic: () => bottone.dispatchEvent(new Event('click')),
    tasto: (key) => documento.dispatchEvent(Object.assign(new Event('keydown'), { key })),
    // Quanti disegni produce un'azione.
    contati: (azione) => { const prima = disegni; azione(); return disegni - prima; },
  };
}

test('2. collegata, reagisce a stato, clic e tastiera', () => {
  const { stato, vista, clic, tasto, contati } = banco();
  assert.equal(contati(() => { clic(); tasto('m'); stato.inverti(3); }), 0, 'prima di collega() è inerte');
  const prima = stato.passi;
  assert.equal(contati(() => vista.collega()), 1, 'collega() disegna una volta');
  assert.equal(contati(clic), 1);
  assert.equal(contati(() => tasto('m')), 1);
  assert.equal(contati(() => tasto('x')), 0);
  assert.deepEqual(stato.passi, [!prima[0], !prima[1], prima[2], prima[3]]);
});

test('2. scollegata, nessun ascoltatore sopravvive', () => {
  const { stato, vista, clic, tasto, contati } = banco();
  vista.collega();
  vista.scollega();
  const prima = stato.passi;
  assert.equal(contati(() => { clic(); tasto('m'); }), 0);
  assert.deepEqual(stato.passi, prima, 'bottone e documento non devono più agire sullo stato');
  assert.equal(contati(() => stato.inverti(3)), 0, 'lo stato non deve più ridisegnare la vista');
  vista.scollega();
});

test('2. ricollegata più volte, reagisce ancora e una volta sola', () => {
  const { vista, clic, tasto, contati } = banco();
  for (let i = 0; i < 5; i++) { vista.collega(); vista.scollega(); }
  vista.collega();
  assert.equal(contati(clic), 1, 'dopo il ricollegamento un clic vale un disegno');
  assert.equal(contati(() => tasto('m')), 1);
  vista.collega();
  assert.equal(contati(clic), 1, 'due collega() di fila non raddoppiano');
  vista.scollega();
  assert.equal(contati(() => { clic(); tasto('m'); }), 0, 'uno scollega() basta');
});

test('2. due viste sullo stesso stato si scollegano da sole', () => {
  const { stato, vista, contati } = banco();
  let altri = 0;
  const altra = new Vista({
    stato, bottone: new EventTarget(), documento: new EventTarget(), disegna: () => { altri++; },
  });
  vista.collega();
  altra.collega();
  vista.scollega();
  altri = 0;
  assert.equal(contati(() => stato.inverti(2)), 0);
  assert.equal(altri, 1);
});

const inizio = (altro = {}) => Object.freeze({ passo: 0, tempo: 0, bpm: 120, fino: 0, ...altro });

test('3. la finestra comprende l\'inizio ed esclude la fine', () => {
  const uno = pianifica(inizio(), { adesso: 0, finestra: 0.5, bpm: 120 });
  assert.deepEqual(uno.colpi, [{ passo: 0, tempo: 0 }]);
  const due = pianifica(uno.cursore, { adesso: 0.25, finestra: 0.5, bpm: 120 });
  assert.deepEqual(due.colpi, [{ passo: 1, tempo: 0.5 }]);
  const tre = pianifica(due.cursore, { adesso: 0.3, finestra: 0.5, bpm: 120 });
  assert.deepEqual(tre.colpi, []);
});

test('3. dopo l\'ultimo passo si riparte dal primo', () => {
  const { colpi } = pianifica(inizio({ passo: PASSI - 1 }), { adesso: 0, finestra: 1.1, bpm: 120 });
  assert.deepEqual(colpi.map((c) => c.passo), [15, 0, 1]);
});

test('3. cambio di tempo: a metà passo si resta a metà passo', () => {
  // A 60 bpm il passo 1 cade a 1. La finestra è arrivata a 0,5: manca mezzo passo.
  const cursore = inizio({ passo: 1, tempo: 1, bpm: 60, fino: 0.5 });
  const { colpi } = pianifica(cursore, { adesso: 0.4, finestra: 1, bpm: 120 });
  assert.deepEqual(colpi.map((c) => c.passo), [1, 2]);
  vicino(colpi[0].tempo, 0.75);
  vicino(colpi[1].tempo, 1.25);
  const lento = pianifica(inizio({ passo: 1, tempo: 1, bpm: 60, fino: 0.5 }), { adesso: 0.4, finestra: 1.2, bpm: 30 });
  vicino(lento.colpi[0].tempo, 1.5);
});

test('3. tempo cambiato di continuo: né salti né doppioni', () => {
  let cursore = inizio();
  let adesso = 0;
  const colpi = [];
  for (let i = 0; i < 5000; i++) {
    // Il cursore del tempo trascinato avanti e indietro, con risvegli fra 5 e 94 ms.
    const bpm = 60 + ((i * 37) % 141);
    const esito = pianifica(cursore, { adesso, finestra: 0.12, bpm });
    assert.ok(esito.cursore.fino >= cursore.fino, 'la finestra non arretra');
    for (const c of esito.colpi) assert.ok(c.tempo >= adesso - 1e-9, 'colpo nel passato');
    colpi.push(...esito.colpi);
    cursore = esito.cursore;
    adesso += 0.005 + ((i * 31) % 90) / 1000;
  }
  assert.ok(colpi.length > 300, `solo ${colpi.length} colpi: il trascinamento blocca il ritmo`);
  colpi.forEach((c, i) => assert.equal(c.passo, i % PASSI, `colpo ${i}`));
  for (let i = 1; i < colpi.length; i++) {
    const distanza = colpi[i].tempo - colpi[i - 1].tempo;
    assert.ok(distanza > 0.3 - 1e-9 && distanza < 1 + 1e-9, `distanza ${distanza} fuori dai tempi usati`);
  }
});

test('3. dopo una sospensione niente raffiche, e la griglia resta', () => {
  // Undici minuti di scheda sospesa a 120 bpm.
  const { colpi } = pianifica(inizio(), { adesso: 660.1, finestra: 0.5, bpm: 120 });
  assert.equal(colpi.length, 1);
  vicino(colpi[0].tempo, 660.5, 1e-6);
  assert.equal(colpi[0].passo, 1321 % PASSI);
});

test('3. una finestra più corta della precedente non arretra', () => {
  const uno = pianifica(inizio(), { adesso: 0, finestra: 0.6, bpm: 120 });
  const due = pianifica(uno.cursore, { adesso: 0.1, finestra: 0.1, bpm: 60 });
  assert.deepEqual(due.colpi, []);
  vicino(due.cursore.fino, 0.6);
  // Fra 0,6 e 1 restavano 0,4 secondi a 120 bpm: a 60 diventano 0,8.
  vicino(due.cursore.tempo, 1.4);
});
