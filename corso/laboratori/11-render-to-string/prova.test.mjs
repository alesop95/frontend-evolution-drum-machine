import { test } from 'node:test';
import assert from 'node:assert/strict';

const { h, scappa, attributi, renderToString, serializzaStato, componi, discordanze } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

test('A: escaping in una sola passata', () => {
  assert.equal(scappa(`<b a="1">'&'</b>`), '&lt;b a=&quot;1&quot;&gt;&#x27;&amp;&#x27;&lt;/b&gt;');
  assert.equal(scappa('&lt;'), '&amp;lt;');
});

test('A: attributi', () => {
  assert.equal(
    attributi({ className: 'step g0', onClick() {}, title: 'a"b', disabled: true, hidden: false, id: null, key: 3, min: 60 }),
    ' class="step g0" title="a&quot;b" disabled="" min="60"',
  );
  assert.throws(() => attributi({ 'x onload=alert(1)': '1' }), /non valido/i);
});

test('A: elementi, testo, valori vuoti e zero', () => {
  assert.equal(renderToString(h('p', null, 'BPM ', 120, null, false, 0)), '<p>BPM 1200</p>');
  assert.equal(renderToString(h('input', { type: 'range', value: 120 })), '<input type="range" value="120">');
});

test('A: componenti, la funzione gira sul server e i gestori non escono', () => {
  const Passo = ({ acceso }) => h('div', { className: 'step', onClick: () => {} }, h('div', { className: acceso ? 'dot on' : 'dot' }));
  const Barra = ({ passi, children }) => h('div', { className: 'bar' }, passi.map((acceso) => h(Passo, { acceso })), children);
  assert.equal(
    renderToString(h(Barra, { passi: [true, false] }, 'fine')),
    '<div class="bar"><div class="step"><div class="dot on"></div></div><div class="step"><div class="dot"></div></div>fine</div>',
  );
});

test('A: il testo ostile resta testo', () => {
  assert.equal(renderToString(h('b', null, '<img src=x onerror=alert(1)>')), '<b>&lt;img src=x onerror=alert(1)&gt;</b>');
});

test('A: lo stato serializzato non chiude lo script e torna identico', () => {
  const stato = { nome: '</script><script>alert(1)</script>', altro: '<!-- & \u2028\u2029', bpm: 120 };
  const testo = serializzaStato(stato);
  assert.doesNotMatch(testo, /[<>&\u2028\u2029]/);
  assert.deepEqual(JSON.parse(testo), stato);
});

const MODELLO = '<div id="root"><!--ssr-outlet--></div>\n<!--ssr-state-->';

test('A: componi copia i dollari alla lettera', () => {
  const pagina = componi(MODELLO, "<b>costa $& e $' e $1</b>", { bpm: 120 });
  assert.equal(pagina, '<div id="root"><b>costa $& e $\' e $1</b></div>\n<script>window.__SSR_STATE__ = {"bpm":120}</script>');
});

test('A: componi rifiuta segnaposto ripetuti, come nel modello della tappa 6', () => {
  assert.throws(() => componi(`<!-- nota: <!--ssr-outlet--> -->${MODELLO}`, '', {}), /ssr-outlet/);
  assert.throws(() => componi('<div></div>', '', {}), /ssr-/);
});

test('A: un segnaposto dentro lo stato non confonde la composizione', () => {
  const pagina = componi(MODELLO, '<i>ok</i>', { nota: '<!--ssr-outlet-->' });
  assert.match(pagina, /<div id="root"><i>ok<\/i><\/div>/);
});

test('B: alberi equivalenti, i gestori non sono una discordanza', () => {
  const server = h('button', { className: 'play-btn' }, 'Play', 1);
  const client = h('button', { className: 'play-btn', onClick() {} }, 'Play', '1');
  assert.deepEqual(discordanze(server, client), []);
});

test('B: il pannello della tappa 6 cambia testo fra server e client', () => {
  const server = h('div', { className: 'status' }, h('span', { id: 'status-msg' }, 'in attesa di hydration'), h('span', null, 'x'));
  const client = h('div', { className: 'status' }, h('span', null, 'Click play to start'));
  assert.deepEqual(discordanze(server, client), [
    { dove: 'radice', motivo: 'figli' },
    { dove: 'radice.0', motivo: 'attributo', nome: 'id' },
    { dove: 'radice.0.0', motivo: 'testo' },
  ]);
});

test('B: tipi diversi, non si scende', () => {
  assert.deepEqual(discordanze(h('div', null, h('b')), h('div', null, h('i', { id: 'x' }))), [{ dove: 'radice.0', motivo: 'tipo' }]);
  assert.deepEqual(discordanze('testo', h('p')), [{ dove: 'radice', motivo: 'tipo' }]);
});
