import test from 'node:test';
import assert from 'node:assert/strict';

const { luminanza, contrasto, insufficienti, sposta, indiciDiTab } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

const vicino = (reale, atteso, tolleranza = 0.005) =>
  assert.ok(Math.abs(reale - atteso) <= tolleranza, `atteso ${atteso}, ottenuto ${reale}`);

test('1. luminanza agli estremi e nel tratto lineare', () => {
  assert.equal(luminanza('#000000'), 0);
  vicino(luminanza('#FFFFFF'), 1, 1e-9);
  // 0x0A / 255 sta sotto 0,04045: qui vale la divisione, non la potenza.
  vicino(luminanza('#0A0A0A'), 10 / 255 / 12.92, 1e-9);
  vicino(luminanza('#00FF00'), 0.7152, 1e-9);
});

test('1. forma breve e maiuscole', () => {
  assert.ok(luminanza('#8ac') > 0);
  assert.equal(luminanza('#8ac'), luminanza('#88AACC'));
});

test('1. contrasto: estremi, simmetria, colori reali', () => {
  vicino(contrasto('#000', '#fff'), 21, 1e-9);
  assert.equal(contrasto('#123456', '#123456'), 1);
  assert.equal(contrasto('#A0A0A0', '#FFFFFF'), contrasto('#FFFFFF', '#A0A0A0'));
  vicino(contrasto('#A0A0A0', '#FFFFFF'), 2.615);
  vicino(contrasto('#6B87AE', '#FFFFFF'), 3.683);
  vicino(contrasto('#262626', '#FFFFFF'), 15.134);
});

test('2. solo le coppie che non passano, col rapporto troncato', () => {
  const esito = insufficienti([
    { nome: 'testo', primo: '#262626', sfondo: '#FFFFFF', soglia: 4.5 },
    { nome: 'filetto come bordo', primo: '#A0A0A0', sfondo: '#FFFFFF', soglia: 3 },
    { nome: 'bordo dei comandi', primo: '#6B87AE', sfondo: '#FFFFFF', soglia: 3 },
    { nome: 'grigio al limite', primo: '#777777', sfondo: '#FFFFFF', soglia: 4.5 },
  ]);
  assert.deepEqual(esito, [
    { nome: 'filetto come bordo', rapporto: 2.61, soglia: 3 },
    { nome: 'grigio al limite', rapporto: 4.47, soglia: 4.5 },
  ]);
});

const GRIGLIA = { righe: 6, passi: 16 };
const da = (riga, passo, key, ctrlKey = false) => sposta({ riga, passo }, { key, ctrlKey }, GRIGLIA);

test('3. frecce, con arresto ai bordi', () => {
  assert.deepEqual(da(2, 5, 'ArrowRight'), { riga: 2, passo: 6 });
  assert.deepEqual(da(2, 5, 'ArrowUp'), { riga: 1, passo: 5 });
  assert.deepEqual(da(0, 0, 'ArrowLeft'), { riga: 0, passo: 0 });
  assert.deepEqual(da(5, 15, 'ArrowDown'), { riga: 5, passo: 15 });
  assert.deepEqual(da(5, 15, 'ArrowRight'), { riga: 5, passo: 15 });
});

test('3. Home e End, con e senza Ctrl', () => {
  assert.deepEqual(da(3, 7, 'Home'), { riga: 3, passo: 0 });
  assert.deepEqual(da(3, 7, 'End'), { riga: 3, passo: 15 });
  assert.deepEqual(da(3, 7, 'Home', true), { riga: 0, passo: 0 });
  assert.deepEqual(da(3, 7, 'End', true), { riga: 5, passo: 15 });
});

test('3. gli altri tasti restano al browser', () => {
  assert.ok(da(0, 0, 'ArrowRight'), 'prima completa le frecce');
  for (const key of ['Tab', 'Enter', ' ', 'a', 'Escape']) assert.equal(da(0, 0, key), null, key);
  assert.equal(da(3, 7, 'ArrowRight', true), null);
});

const fermate = (matrice) => matrice.flatMap((riga, i) => riga.flatMap((v, j) => (v === 0 ? [[i, j]] : [])));

test('4. una sola fermata, dove sta il focus', () => {
  const matrice = indiciDiTab({ riga: 1, passo: 3 }, GRIGLIA);
  assert.equal(matrice.flat().length, 96);
  assert.deepEqual(fermate(matrice), [[1, 3]]);
  assert.ok(matrice.flat().every((v) => v === 0 || v === -1));
});

test('4. se la griglia si restringe la fermata non sparisce', () => {
  assert.deepEqual(fermate(indiciDiTab({ riga: 5, passo: 15 }, { righe: 4, passi: 8 })), [[3, 7]]);
});
