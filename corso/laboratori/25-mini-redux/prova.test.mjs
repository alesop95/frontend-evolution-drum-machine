import test from 'node:test';
import assert from 'node:assert/strict';

const { createStore, combineReducers, applyMiddleware } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

const PIU = { type: 'PIU' };
const conta = (n = 0, azione) => (azione.type === 'PIU' ? n + 1 : n);
const passi = (s = Object.freeze([false, false]), azione) =>
  (azione.type === 'PASSO' ? Object.freeze(s.map((v, i) => (i === azione.indice ? !v : v))) : s);

test('1. la creazione produce lo stato iniziale, o rispetta quello ricevuto', () => {
  assert.equal(createStore(conta).getState(), 0);
  assert.equal(createStore(conta, 5).getState(), 5);
});

test('1. dispatch aggiorna, poi avvisa, e restituisce l\'azione', () => {
  const s = createStore(conta);
  const visti = [];
  s.subscribe(() => visti.push(s.getState()));
  assert.equal(s.dispatch(PIU), PIU);
  s.dispatch(PIU);
  assert.deepEqual(visti, [1, 2]);
});

test('1. un\'azione senza type di tipo stringa viene rifiutata', () => {
  const s = createStore(conta);
  for (const guasta of [undefined, null, {}, { type: undefined }, { type: 7 }, () => {}]) {
    assert.throws(() => s.dispatch(guasta));
  }
  assert.equal(s.getState(), 0);
});

test('1. annullare toglie una sola iscrizione, una volta sola', () => {
  const s = createStore(conta);
  let avvisi = 0;
  const f = () => { avvisi += 1; };
  const via = s.subscribe(f);
  s.subscribe(f);
  via();
  via();
  s.dispatch(PIU);
  assert.equal(avvisi, 1);
});

test('1. iscriversi o togliersi durante un avviso conta dal prossimo', () => {
  const s = createStore(conta);
  const visti = [];
  const viaA = s.subscribe(() => { visti.push('a'); viaA(); viaB(); s.subscribe(() => visti.push('c')); });
  const viaB = s.subscribe(() => visti.push('b'));
  s.dispatch(PIU);
  assert.deepEqual(visti, ['a', 'b']);
  s.dispatch(PIU);
  assert.deepEqual(visti, ['a', 'b', 'c']);
});

test('1. un iscritto può inviare un\'altra azione', () => {
  const s = createStore(conta);
  s.subscribe(() => { if (s.getState() < 3) s.dispatch(PIU); });
  s.dispatch(PIU);
  assert.equal(s.getState(), 3);
});

test('1. un riduttore non invia azioni, e un suo errore non blocca il negozio', () => {
  let s;
  s = createStore((n = 0, azione) => {
    if (azione.type === 'GUASTO') throw new Error('guasto');
    if (azione.type === 'FURBO') s.dispatch(PIU);
    return conta(n, azione);
  });
  assert.throws(() => s.dispatch({ type: 'FURBO' }));
  assert.throws(() => s.dispatch({ type: 'GUASTO' }), /guasto/);
  assert.equal(s.getState(), 0);
  s.dispatch(PIU);
  assert.equal(s.getState(), 1);
});

test('2. ogni riduttore riceve solo la propria fetta', () => {
  const viste = [];
  const spia = (s = 'x', azione) => { viste.push([s, azione.type]); return s; };
  const radice = combineReducers({ n: conta, spia });
  const s = radice(undefined, { type: 'INIZIO' });
  assert.deepEqual(s, { n: 0, spia: 'x' });
  assert.deepEqual(radice(s, PIU), { n: 1, spia: 'x' });
  assert.deepEqual(viste, [['x', 'INIZIO'], ['x', 'PIU']]);
});

test('2. se nulla cambia restituisce lo stesso oggetto', () => {
  const radice = combineReducers({ n: conta, passi });
  const s = radice(undefined, { type: 'INIZIO' });
  assert.equal(radice(s, { type: 'ALTRO' }), s);
});

test('2. se una fetta cambia, le altre conservano il riferimento e il vecchio stato resta intatto', () => {
  // L'ordine delle chiavi non deve contare: la fetta che cambia sta una volta prima e una dopo.
  for (const radice of [combineReducers({ n: conta, passi }), combineReducers({ passi, n: conta })]) {
    const s = Object.freeze(radice(undefined, { type: 'INIZIO' }));
    const dopo = radice(s, PIU);
    assert.notEqual(dopo, s);
    assert.equal(dopo.n, 1);
    assert.equal(s.n, 0);
    assert.equal(dopo.passi, s.passi);
  }
});

test('2. si annida', () => {
  const radice = combineReducers({ dentro: combineReducers({ n: conta }), passi });
  const s = radice(undefined, { type: 'INIZIO' });
  assert.equal(radice(s, { type: 'ALTRO' }), s);
  assert.equal(radice(s, { type: 'PASSO', indice: 1 }).dentro, s.dentro);
});

test('2. undefined è un errore che nomina la chiave; null, 0 e false sono valori', () => {
  assert.throws(() => combineReducers({ n: conta, smemorato: () => {} })(undefined, PIU), /smemorato/);
  const falsi = combineReducers({ a: () => null, b: () => 0, c: () => false });
  assert.deepEqual(falsi(undefined, PIU), { a: null, b: 0, c: false });
});

test('3. il primo middleware è il più esterno e l\'esito risale la catena', () => {
  const diario = [];
  const spia = (nome) => () => (next) => (azione) => {
    diario.push(`${nome} prima`);
    const esito = next(azione);
    diario.push(`${nome} dopo`);
    return `${nome}(${typeof esito === 'string' ? esito : esito.type})`;
  };
  const s = createStore(conta, applyMiddleware(spia('A'), spia('B')));
  assert.equal(s.dispatch(PIU), 'A(B(PIU))');
  assert.deepEqual(diario, ['A prima', 'B prima', 'B dopo', 'A dopo']);
  assert.equal(s.getState(), 1);
});

test('3. store.dispatch ripercorre tutta la catena, next no', () => {
  const visti = [];
  const spia = () => (next) => (azione) => { visti.push(azione.type); return next(azione); };
  const doppio = (store) => (next) => (azione) =>
    (azione.type === 'DOPPIO' ? [store.dispatch(PIU), store.dispatch(PIU)] : next(azione));
  const s = createStore(conta, 10, applyMiddleware(spia, doppio));
  s.dispatch({ type: 'DOPPIO' });
  assert.deepEqual(visti, ['DOPPIO', 'PIU', 'PIU']);
  assert.equal(s.getState(), 12);
});

test('3. getState cambia fra prima e dopo next', () => {
  const visti = [];
  const spia = (store) => (next) => (azione) => {
    const prima = store.getState();
    const esito = next(azione);
    visti.push([prima, store.getState()]);
    return esito;
  };
  createStore(conta, applyMiddleware(spia)).dispatch(PIU);
  assert.deepEqual(visti, [[0, 1]]);
});

test('3. inviare durante la costruzione della catena è un errore', () => {
  const frettoloso = (store) => { store.dispatch(PIU); return (next) => next; };
  assert.throws(() => createStore(conta, applyMiddleware(frettoloso)));
});

test('3. ogni negozio ha la sua catena e gli iscritti funzionano ancora', () => {
  const potenzia = applyMiddleware(() => (next) => next);
  const [a, b] = [createStore(conta, potenzia), createStore(conta, potenzia)];
  let avvisi = 0;
  a.subscribe(() => { avvisi += 1; });
  a.dispatch(PIU);
  assert.deepEqual([a.getState(), b.getState(), avvisi], [1, 0, 1]);
});
