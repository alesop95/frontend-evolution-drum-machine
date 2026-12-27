import test from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import vm from 'node:vm';

const { Eventi, Modello } = await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

v8.setFlagsFromString('--expose_gc');
const raccogli = vm.runInNewContext('gc');

test('1. avvisa nell\'ordine, con argomenti e contesto', () => {
  const e = new Eventi(), io = {}, visti = [];
  assert.equal(e.on('x', function (...a) { visti.push(['uno', this, a]); }, io), e);
  e.on('x', function () { visti.push(['due', this]); });
  assert.equal(e.emetti('x', 1, 2), e);
  e.emetti('y');
  assert.equal(visti.length, 2);
  assert.equal(visti[0][1], io);
  assert.deepEqual(visti[0][2], [1, 2]);
  assert.equal(visti[1][1], e);
});

test('1. off toglie solo ciò che corrisponde', () => {
  const e = new Eventi(), a = {}, b = {}, visti = [];
  const f = function () { visti.push(this === a ? 'a' : 'b'); };
  e.on('x', f, a).on('x', f, b).on('y', f, a);
  e.off('x', f, a);
  e.emetti('x').emetti('y');
  assert.deepEqual(visti, ['b', 'a']);
  e.off(undefined, f, a);
  e.emetti('y');
  assert.equal(visti.length, 2);
  e.off('x');
  e.emetti('x');
  assert.equal(visti.length, 2);
  e.off('mai registrato');
});

test('1. chi si toglie durante un avviso non fa perdere il turno agli altri', () => {
  const e = new Eventi(), visti = [];
  const prima = () => { visti.push('prima'); e.off('x', prima); };
  e.on('x', prima).on('x', () => visti.push('dopo'));
  e.emetti('x').emetti('x');
  assert.deepEqual(visti, ['prima', 'dopo', 'dopo']);
});

test('1. chi si aggiunge durante un avviso aspetta il successivo', () => {
  const e = new Eventi(), visti = [];
  e.on('x', () => { if (visti.push('vecchio') === 1) e.on('x', () => visti.push('nuovo')); });
  e.emetti('x');
  assert.deepEqual(visti, ['vecchio']);
  e.emetti('x');
  assert.deepEqual(visti, ['vecchio', 'vecchio', 'nuovo']);
});

test('1. nomi che esistono su Object.prototype', () => {
  const e = new Eventi();
  let n = 0;
  e.emetti('toString').emetti('constructor');
  e.on('constructor', () => { n++; }).emetti('constructor');
  assert.equal(n, 1);
});

test('2. listenTo chiama con this = chi ascolta', () => {
  const m = new Eventi(), vista = new Eventi();
  let io, arg;
  assert.equal(vista.listenTo(m, 'x', function (a) { io = this; arg = a; }), vista);
  m.emetti('x', 7);
  assert.equal(io, vista);
  assert.equal(arg, 7);
});

test('2. stopListening non tocca gli altri ascoltatori', () => {
  const m = new Eventi(), a = new Eventi(), b = new Eventi(), visti = [];
  const f = function () { visti.push(this === a ? 'a' : this === b ? 'b' : 'm'); };
  a.listenTo(m, 'x', f);
  b.listenTo(m, 'x', f);
  m.on('x', f);
  assert.equal(a.stopListening(), a);
  m.emetti('x');
  assert.deepEqual(visti, ['b', 'm']);
});

test('2. una chiusura parziale lascia chiudibile il resto', () => {
  const m = new Eventi(), altro = new Eventi(), vista = new Eventi(), visti = [];
  vista.listenTo(m, 'x', () => visti.push('x'));
  vista.listenTo(m, 'y', () => visti.push('y'));
  vista.listenTo(altro, 'x', () => visti.push('altro'));
  vista.stopListening(m, 'x');
  m.emetti('x').emetti('y');
  altro.emetti('x');
  assert.deepEqual(visti, ['y', 'altro']);
  vista.stopListening(m);
  m.emetti('y');
  altro.emetti('x');
  assert.deepEqual(visti, ['y', 'altro', 'altro']);
  vista.stopListening();
  altro.emetti('x');
  assert.equal(visti.length, 3);
});

test('2. dopo una chiusura parziale, quella totale chiude anche il resto', () => {
  const m = new Eventi(), vista = new Eventi();
  let n = 0;
  vista.listenTo(m, 'x', () => { n++; }).listenTo(m, 'y', () => { n++; });
  vista.stopListening(m, 'x').stopListening();
  m.emetti('x').emetti('y');
  assert.equal(n, 0);
});

/* Un turno di macrotask prima di raccogliere: deref trattiene l'oggetto fino a fine turno. */
async function sparisce(ref) {
  for (let i = 0; i < 10; i++) {
    await new Promise((ok) => setTimeout(ok));
    raccogli();
    if (ref.deref() === undefined) return true;
  }
  return false;
}

test('2. il modello non trattiene una vista che ha smesso di ascoltare', async () => {
  const m = new Eventi();
  const nuova = (chiudi) => {
    const vista = new Eventi();
    vista.listenTo(m, 'x', function () { return this; });
    if (chiudi) vista.stopListening();
    return new WeakRef(vista);
  };
  const rimossa = nuova(true), fantasma = nuova(false);
  assert.equal(await sparisce(rimossa), true, 'la vista rimossa è ancora raggiungibile');
  assert.notEqual(fantasma.deref(), undefined, 'una vista in ascolto deve restare viva');
  m.emetti('x');
});

test('2. la vista non trattiene un modello che ha smesso di ascoltare', async () => {
  const vista = new Eventi();
  const ref = (() => {
    const m = new Eventi();
    vista.listenTo(m, 'x', () => {});
    vista.stopListening(m);
    return new WeakRef(m);
  })();
  assert.equal(await sparisce(ref), true, 'il modello abbandonato è ancora raggiungibile');
  vista.emetti('x');
});

const diario = (m, ...nomi) => {
  const visti = [];
  for (const n of [...nomi.map((k) => `change:${k}`), 'change']) m.on(n, () => visti.push(n));
  return visti;
};

test('3. prima gli attributi, poi un solo change', () => {
  const m = new Modello({ a: 1, b: 1, c: 1 });
  const visti = diario(m, 'a', 'b', 'c');
  assert.equal(m.set({ a: 2, b: 2, c: 1 }), m);
  assert.deepEqual(visti, ['change:a', 'change:b', 'change']);
  m.set('c', 5);
  assert.equal(m.get('c'), 5);
  assert.deepEqual(visti.slice(3), ['change:c', 'change']);
});

test('3. un valore uguale non emette nulla', () => {
  const m = new Modello({ n: NaN, falso: false, zero: 0 });
  const visti = diario(m, 'n', 'falso', 'zero', 'x');
  m.set({ n: NaN, falso: false, zero: 0 });
  m.set('x', undefined);
  assert.deepEqual(visti, []);
  m.set('falso', 0);
  assert.deepEqual(visti, ['change:falso', 'change']);
});

test('3. gli eventi vedono tutti i valori nuovi', () => {
  const m = new Modello({ a: 1, b: 1 });
  let visto;
  m.on('change:a', (modello, valore) => { visto = [modello === m, valore, modello.get('b')]; });
  m.set({ a: 2, b: 2 });
  assert.deepEqual(visto, [true, 2, 2]);
});

test('3. gli attributi iniziali sono una copia', () => {
  const iniziali = { a: 1 };
  const m = new Modello(iniziali), altro = new Modello(iniziali);
  m.set('a', 2);
  assert.equal(iniziali.a, 1);
  iniziali.a = 9;
  assert.equal(altro.get('a'), 1);
  assert.equal(new Modello().get('toString'), undefined);
});

test('3. set annidato in change:nome: un solo change, alla fine', () => {
  const m = new Modello({ a: 1, b: 1 });
  m.on('change:a', () => m.set('b', 2));
  const visti = diario(m, 'a', 'b');
  let stato;
  m.on('change', () => { stato = [m.get('a'), m.get('b')]; });
  m.set('a', 2);
  assert.deepEqual(visti, ['change:b', 'change:a', 'change']);
  assert.deepEqual(stato, [2, 2]);
});

test('3. set annidato in change: segue un altro change', () => {
  const m = new Modello({ a: 1, b: 1 });
  const visti = diario(m, 'a', 'b');
  m.on('change', () => m.set('b', 2));
  m.set('a', 2);
  assert.deepEqual(visti, ['change:a', 'change', 'change:b', 'change']);
});

test('3. un\'eccezione non lascia il modello bloccato', () => {
  const m = new Modello({ a: 1 });
  const rotto = () => { throw new Error('vista rotta'); };
  m.on('change:a', rotto);
  assert.throws(() => m.set('a', 2), /vista rotta/);
  m.off('change:a', rotto);
  const visti = diario(m, 'a');
  m.set('a', 2);
  assert.deepEqual(visti, []);
  m.set('a', 3);
  assert.deepEqual(visti, ['change:a', 'change']);
});
