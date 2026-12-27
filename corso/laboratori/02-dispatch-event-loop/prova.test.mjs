import test from 'node:test';
import assert from 'node:assert/strict';

const { nodo, spedisci, delega, creaCiclo } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

function barra() {
  const bar = nodo('bar');
  const step = nodo('step3', { classi: ['step', 'red-step'], genitore: bar });
  const dot = nodo('dot3', { classi: ['dot'], genitore: step });
  const separatore = nodo('sep', { classi: ['step-separator'], genitore: bar });
  return { bar, step, dot, separatore };
}

test('1. spedisci: cattura dall\'alto, risalita dal basso, target fisso', () => {
  const { bar, step, dot } = barra();
  const visto = [];
  const nota = (fase) => (e) => visto.push(`${fase} ${e.currentTarget.nome} da ${e.target.nome}`);
  for (const n of [bar, step, dot]) {
    n.ascoltatori.push({ tipo: 'click', funzione: nota('risale') });
    n.ascoltatori.push({ tipo: 'click', funzione: nota('cattura'), cattura: true });
    n.ascoltatori.push({ tipo: 'keydown', funzione: nota('mai') });
  }
  spedisci(dot, 'click');
  assert.deepEqual(visto, [
    'cattura bar da dot3', 'cattura step3 da dot3', 'cattura dot3 da dot3',
    'risale dot3 da dot3', 'risale step3 da dot3', 'risale bar da dot3',
  ]);
});

test('1. spedisci: stopPropagation completa il nodo e poi si ferma', () => {
  const { bar, step, dot } = barra();
  const visto = [];
  step.ascoltatori.push({ tipo: 'click', funzione: (e) => { visto.push('primo'); e.stopPropagation(); } });
  step.ascoltatori.push({ tipo: 'click', funzione: () => visto.push('secondo') });
  bar.ascoltatori.push({ tipo: 'click', funzione: () => visto.push('bar') });
  spedisci(dot, 'click');
  assert.deepEqual(visto, ['primo', 'secondo']);
});

test('1. spedisci: fermarsi in cattura impedisce anche la risalita', () => {
  const { bar, step, dot } = barra();
  const visto = [];
  bar.ascoltatori.push({ tipo: 'click', cattura: true, funzione: (e) => { visto.push(e.tipo); e.stopPropagation(); } });
  for (const n of [bar, step, dot]) n.ascoltatori.push({ tipo: 'click', funzione: () => visto.push('risale') });
  step.ascoltatori.push({ tipo: 'click', cattura: true, funzione: () => visto.push('step') });
  spedisci(dot, 'click');
  assert.deepEqual(visto, ['click']);
});

test('1. spedisci: il percorso è fissato prima del primo ascoltatore', () => {
  const { bar, step, dot } = barra();
  const visto = [];
  dot.ascoltatori.push({ tipo: 'click', funzione: () => { dot.genitore = null; step.genitore = null; } });
  bar.ascoltatori.push({ tipo: 'click', funzione: () => visto.push('bar') });
  spedisci(dot, 'click');
  assert.deepEqual(visto, ['bar']);
});

// Gli eventi della prova di delega si costruiscono a mano, così l'esercizio 2
// si può affrontare anche prima di avere risolto l'1.
test('2. delega: un clic sul dot trova lo step, sul separatore niente', () => {
  const { bar, step, dot, separatore } = barra();
  const trovati = [];
  const ascolta = delega('step', (n) => trovati.push(n.nome));
  for (const target of [dot, step, separatore, bar]) ascolta({ target, currentTarget: bar });
  assert.deepEqual(trovati, ['step3', 'step3']);
});

test('2. delega: non si esce dal contenitore', () => {
  const esterno = nodo('esterno', { classi: ['step'] });
  const interno = nodo('interno', { genitore: esterno });
  const foglia = nodo('foglia', { genitore: interno });
  let chiamate = 0;
  delega('step', () => { chiamate += 1; })({ target: foglia, currentTarget: interno });
  assert.equal(chiamate, 0);
  delega('step', () => { chiamate += 1; })({ target: foglia, currentTarget: nodo('altro') });
  assert.equal(chiamate, 1);
  // Il contenitore stesso è escluso, anche se ha la classe cercata.
  delega('step', () => { chiamate += 1; })({ target: foglia, currentTarget: esterno });
  assert.equal(chiamate, 1);
});

test('3. creaCiclo: i microtask passano davanti al task successivo', () => {
  const c = creaCiclo();
  const visto = [];
  c.task(() => {
    visto.push('task 1');
    c.microtask(() => { visto.push('micro A'); c.microtask(() => visto.push('micro B')); });
    c.task(() => visto.push('task 2'));
  });
  c.giro(false);
  assert.deepEqual(visto, ['task 1', 'micro A', 'micro B']);
  c.giro(false);
  assert.deepEqual(visto.at(-1), 'task 2');
});

test('3. creaCiclo: un frame che si ripianifica non gira due volte nello stesso frame', () => {
  const c = creaCiclo();
  const visto = [];
  const disegna = () => { visto.push('frame'); c.microtask(() => visto.push('micro')); c.frame(disegna); };
  c.frame(disegna);
  c.frame(() => visto.push('altro frame'));
  c.giro(false);
  assert.deepEqual(visto, []);
  c.giro(true);
  assert.deepEqual(visto, ['frame', 'micro', 'altro frame']);
  c.giro(true);
  assert.deepEqual(visto, ['frame', 'micro', 'altro frame', 'frame', 'micro']);
});
