import { test } from 'node:test';
import assert from 'node:assert/strict';

const { impronta, creaCacheQuery, mutaOttimista, valutaCondizione } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

/** Orologio a mano e risposte consegnate quando lo decide la prova. */
function banco(opzioni = {}) {
  const b = { ora: 0, chiamate: [] };
  b.cache = creaCacheQuery({ adesso: () => b.ora, staleTime: 1_000, gcTime: 5_000, ...opzioni });
  b.carica = ({ signal }) => new Promise((risolvi, rifiuta) => {
    b.chiamate.push({ signal, risolvi, rifiuta });
  });
  return b;
}
const K = ['ritmi', 'dettaglio', '7'];

test('1: impronta stabile', () => {
  assert.equal(typeof impronta(['ritmi']), 'string');
  assert.equal(impronta(['ritmi', { p: 1, q: { a: 1, b: 2 } }]), impronta(['ritmi', { q: { b: 2, a: 1 }, p: 1 }]));
  assert.equal(impronta(['ritmi', { p: 1, x: undefined }]), impronta(['ritmi', { p: 1 }]));
  assert.notEqual(impronta(['a', 'b']), impronta(['b', 'a']));
  assert.notEqual(impronta(['7']), impronta([7]));
});

test('2: letture simultanee condividono una sola richiesta', async () => {
  const b = banco();
  const p = [b.cache.leggi(K, b.carica), b.cache.leggi([...K], b.carica)];
  assert.equal(b.chiamate.length, 1);
  b.chiamate[0].risolvi('v1');
  assert.deepEqual(await Promise.all(p), ['v1', 'v1']);
});

test('2: fresco fino a staleTime, poi si ricarica tenendo il vecchio dato leggibile', async () => {
  const b = banco();
  const prima = b.cache.leggi(K, b.carica);
  assert.equal(b.chiamate.length, 1);
  b.chiamate[0].risolvi('v1');
  await prima;
  b.ora = 999;
  assert.equal(await b.cache.leggi(K, b.carica), 'v1');
  assert.equal(b.chiamate.length, 1);
  b.ora = 1_000;
  assert.equal(b.cache.stantia(K), true);
  const seconda = b.cache.leggi(K, b.carica);
  assert.equal(b.chiamate.length, 2);
  assert.equal(b.cache.dati(K), 'v1');
  b.chiamate[1].risolvi('v2');
  assert.equal(await seconda, 'v2');
  assert.equal(b.cache.dati(K), 'v2');
});

test("2: l'età parte dall'arrivo, non dalla richiesta", async () => {
  const b = banco();
  const p = b.cache.leggi(K, b.carica);
  assert.equal(b.chiamate.length, 1);
  b.ora = 3_000;
  b.chiamate[0].risolvi('v1');
  await p;
  assert.equal(b.cache.stantia(K), false);
});

test('2: un errore si propaga, conserva il dato e permette di riprovare', async () => {
  const b = banco();
  b.cache.imposta(K, 'v1');
  b.ora = 1_000;
  const p = b.cache.leggi(K, b.carica);
  assert.equal(b.chiamate.length, 1);
  b.chiamate[0].rifiuta(new Error('rete'));
  await assert.rejects(p, /rete/);
  assert.equal(b.cache.dati(K), 'v1');
  const q = b.cache.leggi(K, b.carica);
  assert.equal(b.chiamate.length, 2);
  b.chiamate[1].risolvi('v2');
  assert.equal(await q, 'v2');
});

test('2: la risposta tardiva di una richiesta annullata non sovrascrive', async () => {
  const b = banco();
  const vecchia = b.cache.leggi(K, b.carica);
  assert.equal(b.chiamate.length, 1);
  b.cache.annulla(K);
  assert.equal(b.chiamate[0].signal.aborted, true);
  const nuova = b.cache.leggi(K, b.carica);
  assert.equal(b.chiamate.length, 2);
  b.chiamate[0].risolvi('vecchio');
  await vecchia;
  assert.equal(b.cache.dati(K), undefined);
  // La vecchia, terminando, non deve nemmeno far dimenticare che la nuova è in corso.
  b.cache.leggi(K, b.carica);
  assert.equal(b.chiamate.length, 2);
  b.chiamate[1].risolvi('nuovo');
  await nuova;
  assert.equal(b.cache.dati(K), 'nuovo');
});

test('2: invalidazione per prefisso', async () => {
  const b = banco();
  b.cache.imposta(K, 'r7');
  b.cache.imposta(['ritmi', 'elenco'], []);
  b.cache.imposta(['ritmi-altrui'], 'x');
  b.cache.invalida(['ritmi', 'dettaglio']);
  assert.equal(b.cache.stantia(K), true);
  assert.equal(b.cache.dati(K), 'r7');
  assert.equal(b.cache.stantia(['ritmi', 'elenco']), false);
  b.cache.invalida(['ritmi']);
  assert.equal(b.cache.stantia(['ritmi', 'elenco']), true);
  assert.equal(b.cache.stantia(['ritmi-altrui']), false);
});

test('2: una risposta partita prima dell\'invalidazione resta stantia', async () => {
  const b = banco();
  const p = b.cache.leggi(K, b.carica);
  assert.equal(b.chiamate.length, 1);
  b.cache.invalida(['ritmi']);
  b.chiamate[0].risolvi('v1');
  await p;
  assert.equal(b.cache.dati(K), 'v1');
  assert.equal(b.cache.stantia(K), true);
});

test('2: raccolta solo senza osservatori e dopo gcTime', () => {
  const b = banco();
  const togliA = b.cache.osserva(K);
  const togliB = b.cache.osserva(K);
  b.cache.imposta(K, 'v1');
  b.ora = 60_000;
  b.cache.raccogli();
  assert.equal(b.cache.dati(K), 'v1');
  togliA();
  togliA();
  b.ora = 120_000;
  b.cache.raccogli();
  assert.equal(b.cache.dati(K), 'v1');
  togliB();
  b.ora = 124_999;
  b.cache.raccogli();
  assert.equal(b.cache.dati(K), 'v1');
  b.ora = 125_000;
  b.cache.raccogli();
  assert.equal(b.cache.dati(K), undefined);
});

test('2: la raccolta non tocca una voce che sta caricando', async () => {
  const b = banco();
  const p = b.cache.leggi(K, b.carica);
  assert.equal(b.chiamate.length, 1);
  b.ora = 60_000;
  b.cache.raccogli();
  b.chiamate[0].risolvi('v1');
  await p;
  assert.equal(b.cache.dati(K), 'v1');
});

test('2: rimuovere una voce ne ferma il caricamento', async () => {
  const b = banco();
  b.cache.imposta(K, 'v1');
  b.ora = 1_000;
  const p = b.cache.leggi(K, b.carica);
  assert.equal(b.chiamate.length, 1);
  b.cache.rimuovi(K);
  assert.equal(b.chiamate[0].signal.aborted, true);
  assert.equal(b.cache.dati(K), undefined);
  b.chiamate[0].risolvi('v2');
  await p;
  assert.equal(b.cache.dati(K), undefined);
});

test('3: il dato nuovo si vede prima della risposta, poi è da rileggere', async () => {
  const b = banco();
  b.cache.imposta(K, { bpm: 120 });
  let conferma;
  const p = mutaOttimista({
    cache: b.cache, chiave: K,
    applica: (r) => ({ ...r, bpm: 90 }),
    invia: () => new Promise((ok) => { conferma = ok; }),
  });
  assert.deepEqual(b.cache.dati(K), { bpm: 90 });
  await new Promise((r) => { setImmediate(r); }); // invia può partire anche un istante dopo
  conferma('fatto');
  assert.equal(await p, 'fatto');
  assert.equal(b.cache.stantia(K), true);
});

test('3: se il server rifiuta, torna il dato di prima', async () => {
  const b = banco();
  const originale = { bpm: 120 };
  b.cache.imposta(K, originale);
  await assert.rejects(mutaOttimista({
    cache: b.cache, chiave: K,
    applica: (r) => ({ ...r, bpm: 90 }),
    invia: async () => { throw new Error('412'); },
  }), /412/);
  assert.equal(b.cache.dati(K), originale);
  assert.equal(b.cache.stantia(K), true);
});

test('3: una lettura partita prima non cancella la modifica ottimistica', async () => {
  const b = banco();
  b.cache.imposta(K, { bpm: 120 });
  b.ora = 1_000;
  const lettura = b.cache.leggi(K, b.carica);
  let conferma;
  const p = mutaOttimista({
    cache: b.cache, chiave: K,
    applica: (r) => ({ ...r, bpm: 90 }),
    invia: () => new Promise((ok) => { conferma = ok; }),
  });
  b.chiamate[0].risolvi({ bpm: 120 });
  await lettura;
  assert.deepEqual(b.cache.dati(K), { bpm: 90 });
  await new Promise((r) => { setImmediate(r); }); // invia può partire anche un istante dopo
  conferma();
  await p;
});

test('2: una risposta più lenta di gcTime non si raccoglie appena arrivata', async () => {
  let ora = 0;
  const cache = creaCacheQuery({ adesso: () => ora, gcTime: 5_000 });
  let arriva;
  const lettura = cache.leggi(K, () => new Promise((r) => { arriva = r; }));
  await new Promise((r) => { setImmediate(r); });
  ora = 6_000;
  arriva('dato');
  await lettura;
  cache.raccogli();
  assert.equal(cache.dati(K), 'dato');
  ora = 10_999;
  cache.raccogli();
  assert.equal(cache.dati(K), 'dato');
  ora = 11_000;
  cache.raccogli();
  assert.equal(cache.dati(K), undefined);
});

test('2: un dato riscritto ricomincia la sua attesa', () => {
  let ora = 0;
  const cache = creaCacheQuery({ adesso: () => ora, gcTime: 5_000 });
  cache.imposta(K, 'vecchio');
  ora = 6_000;
  cache.imposta(K, 'nuovo');
  cache.raccogli();
  assert.equal(cache.dati(K), 'nuovo');
});

test('4: If-Match, confronto forte', () => {
  const put = (ifMatch, etag = '"3"') => valutaCondizione({ metodo: 'PUT', ifMatch }, etag);
  assert.equal(put('"3"'), 200);
  assert.equal(put('"2"'), 412);
  assert.equal(put('"1", "3"'), 200);
  assert.equal(put('W/"3"'), 412);
  assert.equal(put('W/"3"', 'W/"3"'), 412);
  assert.equal(put('*'), 200);
  assert.equal(put('*', null), 412);
  assert.equal(put(undefined), 428);
});

test('4: If-None-Match, confronto debole', () => {
  const get = (ifNoneMatch, metodo = 'GET') => valutaCondizione({ metodo, ifNoneMatch }, '"3"');
  assert.equal(get('"3"'), 304);
  assert.equal(get('W/"3"'), 304);
  assert.equal(get('"2", "3"', 'HEAD'), 304);
  assert.equal(get('"2"'), 200);
  assert.equal(get(undefined), 200);
  assert.equal(get('*', 'POST'), 412);
});
