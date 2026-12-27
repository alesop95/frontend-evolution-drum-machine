import test from 'node:test';
import assert from 'node:assert/strict';

const { serializza, specificita, dichiarazioneVincente } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

test('1. serializza uno step della drum machine', () => {
  const step = {
    tag: 'div',
    attributi: { class: 'step red-step', 'step-number': 0 },
    figli: [{ tag: 'div', attributi: { class: 'dot' } }],
  };
  assert.equal(serializza(step), '<div class="step red-step" step-number="0"><div class="dot"></div></div>');
});

test('1. serializza: il testo non può diventare markup', () => {
  assert.equal(serializza({ tag: 'p', figli: [{ testo: 'a < b && c > d' }] }), '<p>a &lt; b &amp;&amp; c &gt; d</p>');
  assert.equal(serializza({ tag: 'span', attributi: { title: 'dice "ok" & <via>' } }), '<span title="dice &quot;ok&quot; &amp; <via>"></span>');
});

test('1. serializza: gli elementi vuoti non si chiudono', () => {
  assert.equal(
    serializza({ tag: 'div', figli: [{ tag: 'input', attributi: { type: 'range' } }, { tag: 'br' }, { testo: 'x' }] }),
    '<div><input type="range"><br>x</div>',
  );
});

test('2. specificita dei selettori di style.css', () => {
  const casi = [
    ['.step', [0, 1, 0]],
    ['.step:hover', [0, 2, 0]],
    ['#icon.muted-icon', [1, 1, 0]],
    ['.page-header h1', [0, 1, 1]],
    ['.active-step .dot.clicked', [0, 3, 0]],
    ['#bpm-range::-webkit-slider-thumb', [1, 0, 1]],
    ['*::before', [0, 0, 1]],
  ];
  for (const [selettore, attesa] of casi) assert.deepEqual(specificita(selettore), attesa, selettore);
});

test('2. specificita con attributi e combinatori', () => {
  assert.deepEqual(specificita('*'), [0, 0, 0]);
  assert.deepEqual(specificita('#bar > div[step-number="3"] ~ .step'), [1, 2, 1]);
  assert.deepEqual(specificita('ul li + li'), [0, 0, 3]);
});

test('3. senza !important il passaggio del mouse batterebbe lo step attivo', () => {
  const hover = { selettore: '.step:hover', valore: 'brightness(1.25)' };
  const attivo = { selettore: '.active-step', valore: 'brightness(1.5) saturate(1.8)' };
  assert.equal(dichiarazioneVincente([hover, attivo]), hover);
  const attivoImportante = { ...attivo, importante: true };
  assert.equal(dichiarazioneVincente([hover, attivoImportante]), attivoImportante);
  assert.equal(dichiarazioneVincente([attivoImportante, hover]), attivoImportante);
  // Fra due dichiarazioni importanti si torna a confrontare la specificità.
  const hoverImportante = { ...hover, importante: true };
  assert.equal(dichiarazioneVincente([hoverImportante, attivoImportante]), hoverImportante);
});

test('3. a parità di specificità vince l\'ultima, e undici classi non battono un id', () => {
  const a = { selettore: '.step', valore: '1' };
  const b = { selettore: '.red-step', valore: '2' };
  assert.equal(dichiarazioneVincente([a, b]), b);
  assert.equal(dichiarazioneVincente([b, a]), a);
  const id = { selettore: '#b1', valore: 'verde' };
  const classi = { selettore: '.a.b.c.d.e.f.g.h.i.j.k', valore: 'giallo' };
  assert.equal(dichiarazioneVincente([id, classi]), id);
  assert.equal(dichiarazioneVincente([]), null);
});
