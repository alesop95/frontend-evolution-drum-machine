import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import * as crea from './src/azioni/creatori.js';
import * as riduttori from './src/riduttori/index.js';
import creaOrologio from './src/middleware/orologio.js';
import creaSuono from './src/middleware/suono.js';

/*
 * Con le dipendenze installate si usa Redux; senza, il mini-Redux del laboratorio 25, che ha la
 * stessa forma. La consegna non contiene node_modules e la prova gira in entrambi i casi.
 */
const redux = await import('redux')
  .catch(() => import('../../laboratori/25-mini-redux/soluzione.mjs'));
const { applyMiddleware, combineReducers } = redux;
const createStore = redux.legacy_createStore ?? redux.createStore;

const radice = combineReducers({ ...riduttori });
const stato = (...azioni) => azioni.reduce(radice, radice(undefined, { type: '@@inizio' }));
const accesi = (s) => s.ritmo.accesi.flatMap((v, i) => (v ? [i] : []));

function allestisci() {
  const suonati = [];
  let nato = false;
  const motore = {
    attiva() { const nuovo = !nato; nato = true; return nuovo; },
    suona: (i) => suonati.push(i),
  };
  const negozio = createStore(radice, applyMiddleware(creaOrologio(), creaSuono(motore)));
  return { negozio, suonati };
}

test('lo stato iniziale è quello della tappa 0', () => {
  const s = stato();
  assert.deepEqual(accesi(s), [0, 2, 4, 6, 8, 10, 12, 14]);
  assert.deepEqual([s.trasporto.passoAttivo, s.trasporto.bpm, s.trasporto.suona], [0, 120, false]);
});

test('accendere un passo crea una fetta nuova e lascia intatte le altre', () => {
  const prima = stato();
  const dopo = radice(prima, crea.commutaPasso(1));
  assert.equal(prima.ritmo.accesi[1], false);
  assert.equal(dopo.ritmo.accesi[1], true);
  assert.equal(dopo.trasporto, prima.trasporto);
  assert.equal(radice(prima, { type: 'SCONOSCIUTA' }), prima);
});

test('il muto svuota e ripristina, e un passo acceso durante il muto va perso', () => {
  const muto = stato(crea.commutaMuto(), crea.commutaPasso(3));
  assert.deepEqual(accesi(muto), [3]);
  assert.deepEqual(accesi(radice(muto, crea.commutaMuto())), [0, 2, 4, 6, 8, 10, 12, 14]);
});

test('la testina torna a zero dopo sedici battiti e il tempo resta nei limiti', () => {
  assert.equal(stato(crea.avvia(), ...Array(16).fill(crea.avanza())).trasporto.passoAttivo, 15);
  assert.equal(stato(crea.avvia(), ...Array(17).fill(crea.avanza())).trasporto.passoAttivo, 0);
  assert.equal(stato(crea.impostaBpm(999)).trasporto.bpm, 200);
  assert.equal(stato(crea.impostaBpm(1)).trasporto.bpm, 60);
});

test('il suono segue il riduttore: accendere suona, spegnere no', () => {
  const { negozio, suonati } = allestisci();
  negozio.dispatch(crea.commutaPasso(1));
  negozio.dispatch(crea.commutaPasso(1));
  assert.deepEqual(suonati, [1]);
  assert.equal(negozio.getState().audio.attivo, true);
});

test('l\'orologio batte, cambia passo con il tempo e si ferma', () => {
  mock.timers.enable({ apis: ['setInterval'] });
  try {
    const { negozio, suonati } = allestisci();
    const testina = () => negozio.getState().trasporto.passoAttivo;
    negozio.dispatch(crea.avvia());
    mock.timers.tick(1500);
    assert.equal(testina(), 2);
    assert.deepEqual(suonati, [0, 2]);

    negozio.dispatch(crea.impostaBpm(200));
    mock.timers.tick(900);
    assert.equal(testina(), 5, 'a 200 bpm un battito dura 300 ms, e il vecchio timer è fermo');

    negozio.dispatch(crea.ferma());
    mock.timers.tick(3000);
    assert.equal(testina(), -1);
  } finally {
    mock.timers.reset();
  }
});

test('con il muto l\'orologio cammina senza suonare', () => {
  mock.timers.enable({ apis: ['setInterval'] });
  try {
    const { negozio, suonati } = allestisci();
    negozio.dispatch(crea.commutaMuto());
    negozio.dispatch(crea.commutaPasso(1)); // l'anteprima si sente comunque, come nella tappa 0
    negozio.dispatch(crea.avvia());
    mock.timers.tick(2000);
    assert.equal(negozio.getState().trasporto.passoAttivo, 3);
    assert.deepEqual(suonati, [1]);
  } finally {
    mock.timers.reset();
  }
});
