import { test } from 'node:test';
import assert from 'node:assert/strict';

const { el, confrontaProps, identita, riconcilia, riconciliaFigli, contaRender } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

const passo = (indice, attivo) => el('div', { key: indice, className: attivo ? 'step active' : 'step' });
const barra = (attivo) => el('div', { className: 'bar' }, ...Array.from({ length: 16 }, (_, i) => passo(i, i === attivo)));
const canale = (nome) => el('div', { key: nome, nome });
const nomi = (operazioni) => operazioni.map((o) => o.op);

test('A: confrontaProps riporta solo i cambiamenti, comprese le sparizioni', () => {
  assert.deepEqual(confrontaProps({ a: 1, b: 2, c: 3 }, { a: 1, b: 5, d: 4 }), { b: 5, c: undefined, d: 4 });
  assert.deepEqual(confrontaProps({ a: NaN }, { a: NaN }), {});
});

test('A: identita usa la chiave e ripiega sulla posizione', () => {
  assert.equal(identita(el('div', { key: 0 }), 7), 'k:0');
  assert.equal(identita(el('div'), 7), 'i:7');
});

test('A: alberi uguali, nessuna operazione', () => {
  assert.deepEqual(riconcilia(barra(3), barra(3)), []);
});

test('A: il passo attivo avanza, due soli aggiornamenti su sedici', () => {
  assert.deepEqual(riconcilia(barra(3), barra(4)), [
    { op: 'aggiorna', dove: 'radice/k:3', modifiche: { className: 'step' } },
    { op: 'aggiorna', dove: 'radice/k:4', modifiche: { className: 'step active' } },
  ]);
});

test('A: tipo diverso, sostituzione del sottoalbero intero', () => {
  assert.deepEqual(riconcilia(el('div', {}, el('b')), el('span', {}, el('i'))), [{ op: 'sostituisci', dove: 'radice' }]);
});

test('A: inserimento in testa, con le chiavi si crea un solo nodo', () => {
  const prima = ['kick', 'snare'].map(canale);
  const dopo = ['hat', 'kick', 'snare'].map(canale);
  assert.deepEqual(riconciliaFigli(prima, dopo), [{ op: 'crea', dove: 'radice/k:hat', indice: 0 }]);
});

test('A: inserimento in testa, senza chiavi si aggiorna tutto e si crea in coda', () => {
  const senza = (nome) => el('div', { nome });
  const operazioni = riconciliaFigli(['kick', 'snare'].map(senza), ['hat', 'kick', 'snare'].map(senza));
  assert.deepEqual(nomi(operazioni), ['aggiorna', 'aggiorna', 'crea']);
});

test('A: ultimo in testa, si spostano gli altri come fa React', () => {
  const operazioni = riconciliaFigli(['a', 'b', 'c'].map(canale), ['c', 'a', 'b'].map(canale));
  assert.deepEqual(operazioni, [
    { op: 'sposta', dove: 'radice/k:a', indice: 1 },
    { op: 'sposta', dove: 'radice/k:b', indice: 2 },
  ]);
});

test('A: primo in coda, basta uno spostamento', () => {
  const operazioni = riconciliaFigli(['a', 'b', 'c'].map(canale), ['b', 'c', 'a'].map(canale));
  assert.deepEqual(operazioni, [{ op: 'sposta', dove: 'radice/k:a', indice: 2 }]);
});

test('A: rimozioni prima, stessa chiave con tipo diverso ricreata', () => {
  const operazioni = riconciliaFigli([el('div', { key: 'x' }), canale('y')], [el('span', { key: 'x' })]);
  assert.deepEqual(operazioni, [
    { op: 'rimuovi', dove: 'radice/k:x' },
    { op: 'rimuovi', dove: 'radice/k:y' },
    { op: 'crea', dove: 'radice/k:x', indice: 0 },
  ]);
});

test('A: chiavi ripetute fra fratelli, errore', () => {
  assert.throws(() => riconciliaFigli([], [canale('a'), canale('a')]), /ripetuta/i);
});

const stabile = () => {};
const griglia = (attivo, gestore) =>
  Array.from({ length: 16 }, (_, i) => el('StepButton', { key: i, attivo: i === attivo, onClick: gestore(i) }));

test('B: senza memo si eseguono tutti e sedici, anche se nulla cambia', () => {
  assert.equal(contaRender(griglia(3, () => stabile), griglia(3, () => stabile)), 16);
});

test('B: memo con gestore stabile ne esegue due', () => {
  assert.equal(contaRender(griglia(3, () => stabile), griglia(4, () => stabile), { memo: true }), 2);
});

test('B: memo con una freccia nuova a ogni render li esegue tutti (tappa 5)', () => {
  assert.equal(contaRender(griglia(3, (i) => () => i), griglia(4, (i) => () => i), { memo: true }), 16);
});

test('B: un figlio nuovo si esegue sempre', () => {
  assert.equal(contaRender([canale('a')], [canale('a'), canale('b')], { memo: true }), 1);
});
