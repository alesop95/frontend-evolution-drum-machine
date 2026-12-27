import { test } from 'node:test';
import assert from 'node:assert/strict';

const { creaCache, valutaCacheControl } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

/** Banco di prova: orologio a mano e caricamenti contati. */
function banco() {
  const b = { ora: 0, caricamenti: 0, guasto: false };
  b.cache = creaCache({
    adesso: () => b.ora,
    durata: 60_000,
    carica: async (chiave) => {
      const n = ++b.caricamenti;
      await null;
      if (b.guasto) throw new Error('origine irraggiungibile');
      return `${chiave} v${n}`;
    },
  });
  return b;
}

test('A: prima lettura assente, poi fresco senza ricaricare', async () => {
  const b = banco();
  assert.deepEqual(await b.cache.leggi('/'), { valore: '/ v1', stato: 'assente' });
  b.ora = 59_999;
  assert.deepEqual(await b.cache.leggi('/'), { valore: '/ v1', stato: 'fresco' });
  assert.equal(b.caricamenti, 1);
});

test('A: alla scadenza la prima visita riceve ancora il vecchio valore', async () => {
  const b = banco();
  await b.cache.leggi('/');
  b.ora = 60_000;
  assert.deepEqual(await b.cache.leggi('/'), { valore: '/ v1', stato: 'stantio' });
  await b.cache.quiete();
  assert.deepEqual(await b.cache.leggi('/'), { valore: '/ v2', stato: 'fresco' });
});

test('A: senza letture non si rigenera niente, anche dopo dieci scadenze', async () => {
  const b = banco();
  await b.cache.leggi('/');
  b.ora = 600_000;
  await b.cache.quiete();
  assert.equal(b.caricamenti, 1);
});

test('A: letture simultanee condividono un solo caricamento', async () => {
  const b = banco();
  await Promise.all([b.cache.leggi('/'), b.cache.leggi('/'), b.cache.leggi('/')]);
  assert.equal(b.caricamenti, 1);
  b.ora = 60_000;
  await Promise.all([b.cache.leggi('/'), b.cache.leggi('/')]);
  await b.cache.quiete();
  assert.equal(b.caricamenti, 2);
});

test('A: rigenerazione fallita, resta il vecchio valore e si riprova alla lettura dopo', async () => {
  const b = banco();
  await b.cache.leggi('/');
  b.ora = 60_000;
  b.guasto = true;
  assert.equal((await b.cache.leggi('/')).valore, '/ v1');
  await b.cache.quiete();
  b.guasto = false;
  assert.deepEqual(await b.cache.leggi('/'), { valore: '/ v1', stato: 'stantio' });
  await b.cache.quiete();
  assert.equal((await b.cache.leggi('/')).valore, '/ v3');
});

test('A: primo caricamento fallito, l\'errore arriva a chi legge e poi si può riprovare', async () => {
  const b = banco();
  b.guasto = true;
  await assert.rejects(async () => b.cache.leggi('/'), /irraggiungibile/);
  b.guasto = false;
  assert.equal((await b.cache.leggi('/')).stato, 'assente');
});

test('A: invalida scade subito, senza lasciare il lettore a mani vuote', async () => {
  const b = banco();
  await b.cache.leggi('/');
  b.cache.invalida('/');
  assert.deepEqual(await b.cache.leggi('/'), { valore: '/ v1', stato: 'stantio' });
  await b.cache.quiete();
  assert.equal((await b.cache.leggi('/')).valore, '/ v2');
});

test('A: invalida durante un caricamento, il risultato nasce già scaduto', async () => {
  const b = banco();
  const prima = b.cache.leggi('/');
  b.cache.invalida('/');
  await prima;
  assert.equal((await b.cache.leggi('/')).stato, 'stantio');
});

test('A: chiavi diverse sono indipendenti', async () => {
  const b = banco();
  await b.cache.leggi('/a');
  await b.cache.leggi('/b');
  b.cache.invalida('/a');
  assert.equal((await b.cache.leggi('/b')).stato, 'fresco');
});

test('B: finestra fresca, stantia, scaduta', () => {
  const swr = 'public, s-maxage=60, stale-while-revalidate=30';
  assert.equal(valutaCacheControl(swr, 59), 'fresca');
  assert.equal(valutaCacheControl(swr, 60), 'stantia');
  assert.equal(valutaCacheControl(swr, 89), 'stantia');
  assert.equal(valutaCacheControl(swr, 90), 'scaduta');
});

test('B: s-maxage prevale su max-age, che vale da solo', () => {
  assert.equal(valutaCacheControl('max-age=0, S-MaxAge=60', 10), 'fresca');
  assert.equal(valutaCacheControl('max-age=5', 10), 'scaduta');
});

test('B: no-store, private e no-cache', () => {
  assert.equal(valutaCacheControl('private, max-age=600', 0), 'vietata');
  assert.equal(valutaCacheControl('no-store', 0), 'vietata');
  assert.equal(valutaCacheControl('no-cache, max-age=600', 0), 'scaduta');
});
