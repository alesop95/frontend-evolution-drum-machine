import test from 'node:test';
import assert from 'node:assert/strict';

const { testo, numero, elenco, oggetto, scriviPercorso, perHtml, perCollegamento, perScript } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

const messaggi = (esito) => esito.problemi?.map((p) => p.messaggio);
const luoghi = (esito) => esito.problemi?.map((p) => [p.percorso, p.messaggio]);

test('1. testo e numero accettano solo il proprio tipo, senza conversioni', () => {
  assert.deepEqual(testo()('ciao'), { ok: true, valore: 'ciao' });
  assert.deepEqual(testo()(12), { ok: false, problemi: [{ percorso: [], messaggio: 'atteso un testo' }] });
  assert.deepEqual(numero()(0), { ok: true, valore: 0 });
  for (const dato of ['120', '', null, undefined, NaN, Infinity, [], true]) {
    assert.deepEqual(messaggi(numero()(dato)), ['atteso un numero'], `con ${String(dato)}`);
  }
});

test('1. i limiti comprendono gli estremi', () => {
  const nome = testo({ min: 1, max: 3 });
  assert.equal(nome('a').ok && nome('abc').ok, true);
  assert.deepEqual(messaggi(nome('')), ['almeno 1 caratteri']);
  assert.deepEqual(messaggi(nome('abcd')), ['al massimo 3 caratteri']);
  const bpm = numero({ min: 60, max: 200, intero: true });
  assert.equal(bpm(60).ok && bpm(200).ok, true);
  assert.deepEqual(messaggi(bpm(59)), ['almeno 60']);
  assert.deepEqual(messaggi(bpm(201)), ['al massimo 200']);
  assert.deepEqual(messaggi(bpm(120.5)), ['atteso un numero intero']);
});

const traccia = oggetto({ voce: testo({ min: 1 }), volume: numero({ min: 0, max: 1 }) });
const brano = oggetto({ bpm: numero({ min: 60, max: 200 }), tracce: elenco(traccia, { max: 3 }) });

test('2. un dato valido ritorna uguale ma nuovo', () => {
  const dato = { bpm: 120, tracce: [{ voce: 'kick', volume: 1 }] };
  const esito = brano(dato);
  assert.deepEqual(esito, { ok: true, valore: dato });
  assert.notEqual(esito.valore, dato);
  assert.notEqual(esito.valore.tracce, dato.tracce);
  assert.notEqual(esito.valore.tracce[0], dato.tracce[0]);
});

test('2. raccoglie tutti i problemi con il percorso completo', () => {
  const esito = brano({ bpm: '120', tracce: [{ voce: 'kick', volume: 1 }, { voce: '', volume: 2, extra: 1 }] });
  assert.deepEqual(luoghi(esito), [
    [['bpm'], 'atteso un numero'],
    [['tracce', 1, 'voce'], 'almeno 1 caratteri'],
    [['tracce', 1, 'volume'], 'al massimo 1'],
    [['tracce', 1, 'extra'], 'campo non previsto'],
  ]);
});

test('2. null, elenchi e campi mancanti sono errori previsti, non eccezioni', () => {
  for (const dato of [null, undefined, [], 'x', 3]) assert.deepEqual(messaggi(brano(dato)), ['atteso un oggetto']);
  assert.deepEqual(luoghi(brano({})), [[['bpm'], 'campo mancante'], [['tracce'], 'campo mancante']]);
  assert.deepEqual(luoghi(brano({ bpm: 100, tracce: {} })), [[['tracce'], 'atteso un elenco']]);
});

test('2. un elenco troppo lungo si rifiuta senza esaminare gli elementi', () => {
  let esaminati = 0;
  const conta = elenco(() => { esaminati += 1; return { ok: true, valore: 0 }; }, { max: 2 });
  assert.deepEqual(messaggi(conta([1, 2, 3])), ['al massimo 2 elementi']);
  assert.equal(esaminati, 0);
  assert.equal(conta([1, 2]).ok, true);
});

test('2. le chiavi ereditate non contano e __proto__ è un campo come gli altri', () => {
  assert.deepEqual(luoghi(oggetto({ toString: testo() })({})), [[['toString'], 'campo mancante']]);
  const ricevuto = JSON.parse('{"nome":"a","__proto__":{"admin":true}}');
  assert.deepEqual(luoghi(oggetto({ nome: testo() })(ricevuto)), [[['__proto__'], 'campo non previsto']]);
});

test('3. scrive il percorso in forma leggibile', () => {
  assert.equal(scriviPercorso([]), '');
  assert.equal(scriviPercorso(['bpm']), 'bpm');
  assert.equal(scriviPercorso(['tracce', 2, 'volume']), 'tracce[2].volume');
  assert.equal(scriviPercorso([0, 'nome']), '[0].nome');
});

test('4. perHtml sostituisce i cinque caratteri una volta sola', () => {
  assert.equal(perHtml(`<b class="x">R&B d'autore</b>`), '&lt;b class=&quot;x&quot;&gt;R&amp;B d&#39;autore&lt;/b&gt;');
  assert.equal(perHtml('&lt;'), '&amp;lt;');
  assert.equal(perHtml(12), '12');
});

test('4. perCollegamento decide sul protocollo interpretato', () => {
  for (const buono of ['https://example.com/a?b=1', 'http://example.com', 'mailto:a@example.com', '/ritmi/1', 'ritmi', '#fine']) {
    assert.equal(perCollegamento(buono), buono);
  }
  for (const cattivo of ['javascript:void 0', 'JavaScript:void 0', ' javascript:void 0', 'java\nscript:void 0', 'data:text/html,x', 'http://[']) {
    assert.equal(perCollegamento(cattivo), null, `con ${JSON.stringify(cattivo)}`);
  }
});

test('4. perScript non chiude mai lo script e resta JSON', () => {
  const dato = { nome: '</script><!-- & \u2028 \u2029', bpm: 120 };
  const scritto = perScript(dato);
  assert.doesNotMatch(scritto, /[<>&\u2028\u2029]/);
  assert.ok(scritto.includes('\\u003c/script\\u003e'));
  assert.deepEqual(JSON.parse(scritto), dato);
});
