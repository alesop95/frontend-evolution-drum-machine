import test from 'node:test';
import assert from 'node:assert/strict';

const { analizza, creaRegistro } = await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

/* La tappa 4, trascritta a mano, con una costante inutile in più. */
const TAPPA4 = {
  'index.js': { importa: ['ui.js'], corpo: [['ui.js', 'init']] },
  'ui.js': {
    importa: ['model.js', 'audio.js', 'config.js'],
    esporta: {
      init: [['model.js', 'default'], ['audio.js', 'default'], ['config.js', 'STEP_COUNT'],
        ['config.js', 'GROUP_SIZE'], ['config.js', 'INSTRUMENT_NAMES'], ['config.js', 'STEP_COLORS']]
    }
  },
  'model.js': {
    importa: ['config.js'],
    corpo: [['config.js', 'STEP_COUNT'], ['config.js', 'GROUP_SIZE'], ['config.js', 'DEFAULT_BPM'],
      ['config.js', 'INSTRUMENT_NAMES'], ['config.js', 'SOUND_TYPES'], ['config.js', 'DEFAULT_SOUND_BY_GROUP']],
    esporta: { default: [] }
  },
  'audio.js': { esporta: { default: [] } },
  'config.js': {
    esporta: {
      STEP_COUNT: [], GROUP_SIZE: [], DEFAULT_BPM: [], INSTRUMENT_NAMES: [],
      SOUND_TYPES: [], STEP_COLORS: [], DEFAULT_SOUND_BY_GROUP: [], SOUND_COLOR_HINT: []
    }
  }
};

test('1. nella tappa 4 cade solo la costante mai importata', () => {
  const r = analizza(TAPPA4, 'index.js');
  assert.deepEqual(r.inclusi, ['audio.js', 'config.js', 'index.js', 'model.js', 'ui.js']);
  assert.deepEqual(r.rimosse['config.js'], ['SOUND_COLOR_HINT']);
  assert.deepEqual(r.vive['ui.js'], ['init']);
});

test('1. un modulo importato ma inutilizzato resta se può avere effetti', () => {
  const g = (effetti) => ({
    'index.js': { importa: ['colori.js'] },
    'colori.js': { effetti, importa: ['base.js'], esporta: { HINT: [] } },
    'base.js': { esporta: { x: [] } }
  });
  assert.deepEqual(analizza(g(undefined), 'index.js').inclusi, ['base.js', 'colori.js', 'index.js']);
  assert.deepEqual(analizza(g(false), 'index.js').inclusi, ['index.js']);
});

test('1. effetti: false non toglie un modulo di cui si usa un nome', () => {
  const g = {
    'index.js': { importa: ['kit.js'], corpo: [['kit.js', 'kick']] },
    'kit.js': { effetti: false, importa: ['registro.js'], corpo: [['registro.js', 'apri']], esporta: { kick: [['kit.js', 'busta']], busta: [], snare: [] } },
    'registro.js': { effetti: false, esporta: { apri: [], chiudi: [] } }
  };
  const r = analizza(g, 'index.js');
  assert.deepEqual(r.vive, { 'index.js': [], 'kit.js': ['busta', 'kick'], 'registro.js': ['apri'] });
  assert.deepEqual(r.rimosse['registro.js'], ['chiudi']);
});

test('1. solo le catene partite da un nome vivo sono vive', () => {
  const g = {
    'index.js': { importa: ['barile.js'], corpo: [['barile.js', 'a']] },
    'barile.js': { effetti: false, importa: ['a.js', 'b.js'], esporta: { a: [['a.js', 'a']], b: [['b.js', 'b']] } },
    'a.js': { effetti: false, esporta: { a: [] } },
    'b.js': { effetti: false, esporta: { b: [] } }
  };
  assert.deepEqual(analizza(g, 'index.js').inclusi, ['a.js', 'barile.js', 'index.js']);
});

test('1. il namespace intero tiene vivo tutto', () => {
  const g = {
    'index.js': { importa: ['k.js'], corpo: [['k.js', '*']] },
    'k.js': { effetti: false, esporta: { x: [], y: [] } }
  };
  assert.deepEqual(analizza(g, 'index.js').vive['k.js'], ['x', 'y']);
});

test('1. cicli ammessi, nomi e file inesistenti no', () => {
  const g = {
    'a.js': { importa: ['b.js'], corpo: [['b.js', 'f']] },
    'b.js': { importa: ['a.js'], esporta: { f: [['b.js', 'g']], g: [['b.js', 'f']] } }
  };
  assert.deepEqual(analizza(g, 'a.js').vive['b.js'], ['f', 'g']);
  assert.throws(() => analizza({ 'a.js': { corpo: [['b.js', 'manca']] }, 'b.js': {} }, 'a.js'),
    (e) => /b\.js/.test(e.message) && /manca/.test(e.message));
  assert.throws(() => analizza({ 'a.js': { importa: ['perso.js'] } }, 'a.js'), /perso\.js/);
});

const contatore = (esporta) => {
  let n = 0;
  esporta({ n: () => n, incrementa: () => incrementa });
  function incrementa() { n++; }
};

test('2. il legame è vivo, la copia no', () => {
  const c = creaRegistro({ contatore })('contatore');
  const { n: copia } = c;
  c.incrementa();
  assert.equal(c.n, 1);
  assert.equal(copia, 0);
});

test('2. il namespace è in sola lettura, enumerabile e senza prototipo', () => {
  const c = creaRegistro({ contatore })('contatore');
  assert.throws(() => { c.n = 9; }, TypeError);
  assert.deepEqual(Object.keys(c).sort(), ['incrementa', 'n']);
  assert.equal(Object.getPrototypeOf(c), null);
  assert.equal(c.toString, undefined);
});

test('2. un\'esecuzione per registro, istanza condivisa', () => {
  let volte = 0;
  const importa = creaRegistro({
    stato(esporta) { volte++; const s = {}; esporta({ default: () => s }); },
    a(esporta, importa) { const m = importa('stato'); esporta({ s: () => m.default }); }
  });
  assert.equal(importa('a').s, importa('stato').default);
  assert.equal(volte, 1);
  assert.throws(() => importa('manca'), /manca/);
});

test('2. un ciclo funziona se il nome si legge dopo l\'inizializzazione', () => {
  const importa = creaRegistro({
    pari(esporta, importa) {
      esporta({ pari: () => pari });
      const altro = importa('dispari');
      function pari(n) { return n === 0 ? true : altro.dispari(n - 1); }
    },
    dispari(esporta, importa) {
      esporta({ dispari: () => dispari });
      const altro = importa('pari');
      function dispari(n) { return n === 0 ? false : altro.pari(n - 1); }
    }
  });
  assert.equal(importa('pari').pari(10), true);
  assert.equal(importa('dispari').dispari(10), false);
});
