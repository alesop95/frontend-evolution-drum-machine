import { test } from 'node:test';
import assert from 'node:assert/strict';

const { trovaRotta, decidi, vaIntercettato } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

const ROTTE = [
  { nome: 'ritmo', modello: '/ritmi/:id' },
  { nome: 'nuovo', modello: '/ritmi/nuovo' },
  { nome: 'elenco', modello: '/' },
  { nome: 'versione', modello: '/ritmi/:id/versioni/:v' },
];

test('1: radice, parametro e rotta annidata', () => {
  assert.deepEqual(trovaRotta(ROTTE, '/'), { nome: 'elenco', parametri: {} });
  assert.deepEqual(trovaRotta(ROTTE, '/ritmi/7'), { nome: 'ritmo', parametri: { id: '7' } });
  assert.deepEqual(trovaRotta(ROTTE, '/ritmi/7/versioni/2'), { nome: 'versione', parametri: { id: '7', v: '2' } });
});

test('1: il testo fisso batte il parametro in qualunque ordine', () => {
  assert.equal(trovaRotta(ROTTE, '/ritmi/nuovo')?.nome, 'nuovo');
  assert.equal(trovaRotta([...ROTTE].reverse(), '/ritmi/nuovo')?.nome, 'nuovo');
  const incrociate = [{ nome: 'destra', modello: '/:a/x' }, { nome: 'sinistra', modello: '/x/:a' }];
  assert.equal(trovaRotta(incrociate, '/x/x')?.nome, 'sinistra');
});

test('1: barra finale, segmenti vuoti, lunghezze diverse', () => {
  assert.equal(trovaRotta(ROTTE, '/ritmi/7/')?.parametri.id, '7');
  assert.equal(trovaRotta(ROTTE, '/ritmi//'), null);
  assert.equal(trovaRotta(ROTTE, '/ritmi/'), null);
  assert.equal(trovaRotta(ROTTE, '/ritmi/7/altro'), null);
  assert.equal(trovaRotta(ROTTE, '/Ritmi/7'), null);
});

test('1: i parametri sono decodificati dopo la divisione', () => {
  assert.equal(trovaRotta(ROTTE, '/ritmi/bossa%20nova')?.parametri.id, 'bossa nova');
  assert.equal(trovaRotta(ROTTE, '/ritmi/a%2Fb')?.parametri.id, 'a/b');
  assert.equal(trovaRotta(ROTTE, '/ritmi/%E0%A4'), null);
});

const FILE = new Set(['/index.html', '/favicon.svg', '/assets/index-a1b2.js']);
const esiste = (p) => FILE.has(p);
const PAGINA = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
const chiedi = (percorso, accept = PAGINA, metodo = 'GET') => decidi({ metodo, percorso, accept }, esiste);

test('2: una sotto-rotta aperta dalla barra riceve il guscio', () => {
  const guscio = { tipo: 'ripiego', percorso: '/index.html', cache: 'no-cache' };
  assert.deepEqual(chiedi('/'), guscio);
  assert.deepEqual(chiedi('/ritmi/7'), guscio);
  assert.deepEqual(chiedi('/ritmi/v1.2'), guscio);
});

test("2: l'API non ricade mai sul guscio", () => {
  assert.deepEqual(chiedi('/api/ritmi/999'), { tipo: 'api' });
  assert.deepEqual(chiedi('/api'), { tipo: 'api' });
  assert.deepEqual(chiedi('/api/ritmi/7', '*/*', 'DELETE'), { tipo: 'api' });
  assert.equal(chiedi('/apicoltura')?.tipo, 'ripiego');
});

test('2: file con impronta immutabili, gli altri da rivalidare', () => {
  assert.deepEqual(chiedi('/assets/index-a1b2.js', '*/*'), {
    tipo: 'file', percorso: '/assets/index-a1b2.js', cache: 'public, max-age=31536000, immutable',
  });
  assert.equal(chiedi('/favicon.svg', 'image/*')?.cache, 'no-cache');
});

test('2: un pezzo di codice mancante è un 404, non una pagina', () => {
  assert.deepEqual(chiedi('/assets/index-vecchio.js', '*/*'), { tipo: 'errore', stato: 404 });
  assert.deepEqual(chiedi('/assets/index-vecchio.js'), { tipo: 'errore', stato: 404 });
  assert.deepEqual(chiedi('/logo.png', 'image/avif,*/*;q=0.8'), { tipo: 'errore', stato: 404 });
});

test('2: solo GET e HEAD fuori dall\'API', () => {
  assert.deepEqual(chiedi('/ritmi/7', PAGINA, 'POST'), { tipo: 'errore', stato: 405 });
  assert.equal(chiedi('/ritmi/7', PAGINA, 'HEAD')?.tipo, 'ripiego');
});

const QUI = 'http://localhost:5180/ritmi/7?vista=griglia';
const CLIC = { pulsante: 0, ctrl: false, meta: false, shift: false, alt: false, annullato: false };
const intercetta = (href, clic = {}, altro = {}) => vaIntercettato({ ...CLIC, ...clic }, { href, target: '', download: false, ...altro }, QUI);

test('3: il router prende i clic semplici verso la stessa origine', () => {
  assert.equal(intercetta('/'), true);
  assert.equal(intercetta('/ritmi/8'), true);
  assert.equal(intercetta('8'), true);
  assert.equal(intercetta('/ritmi/8#passi'), true);
  assert.equal(intercetta('/', {}, { target: '_self' }), true);
});

test('3: tutto il resto resta al browser', () => {
  for (const clic of [{ ctrl: true }, { meta: true }, { shift: true }, { alt: true }, { pulsante: 1 }, { annullato: true }]) {
    assert.equal(intercetta('/', clic), false, JSON.stringify(clic));
  }
  assert.equal(intercetta('/', {}, { target: '_blank' }), false);
  assert.equal(intercetta('/ritmo.json', {}, { download: true }), false);
  assert.equal(intercetta('https://developer.mozilla.org/'), false);
  assert.equal(intercetta('http://localhost:3001/'), false);
  assert.equal(intercetta('/api/ritmi'), false);
  assert.equal(intercetta('#passi'), false);
  assert.equal(intercetta('#'), false);
});
