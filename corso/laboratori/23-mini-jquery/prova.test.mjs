import test from 'node:test';
import assert from 'node:assert/strict';

const { creaDollaro, aggiungiEventi } = await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

/* ── DOM finto: quanto basta a selettori semplici e risalita degli eventi ── */

class Elemento {
  #classi = new Set();
  ascoltatori = [];
  figli = [];
  parentNode = null;
  textContent = '';

  constructor(tag, classi = '', ...figli) {
    this.tag = tag;
    for (const c of classi.split(' ').filter(Boolean)) this.#classi.add(c);
    this.append(...figli);
  }

  get classList() {
    const c = this.#classi;
    return { add: (n) => { c.add(n); }, remove: (n) => { c.delete(n); }, contains: (n) => c.has(n) };
  }

  append(...figli) {
    for (const f of figli) { f.parentNode = this; this.figli.push(f); }
  }

  matches(selettore) {
    const [tag, ...classi] = selettore.split('.');
    return (!tag || tag === this.tag) && classi.every((c) => this.#classi.has(c));
  }

  querySelectorAll(selettore) {
    return this.figli.flatMap((f) => [...(f.matches(selettore) ? [f] : []), ...f.querySelectorAll(selettore)]);
  }

  addEventListener(tipo, f) { this.ascoltatori.push({ tipo, f }); }
}

/** Consegna l'evento risalendo dal bersaglio alla radice, come fa il browser. */
function scatena(bersaglio, tipo = 'click') {
  let fermo = false;
  const evento = {
    get target() { return bersaglio; },
    get type() { return tipo; },
    get cancelBubble() { return fermo; },
    stopPropagation() { fermo = true; },
  };
  for (let n = bersaglio; n && !fermo; n = n.parentNode) {
    for (const a of [...n.ascoltatori]) if (a.tipo === tipo) a.f.call(n, evento);
  }
}

const e = (...a) => new Elemento(...a);

/** pagina > barra > 4 step > dot */
function barra() {
  const dot = Array.from({ length: 4 }, () => e('div', 'dot'));
  const step = dot.map((d) => e('div', 'step', d));
  const bar = e('div', 'bar', ...step);
  return { dot, step, bar, pagina: e('body', '', bar) };
}

/* ── Esercizio 1 ─────────────────────────────────────────────────────────── */

test('1. $ accetta selettori, elementi, array, collezioni e il vuoto', () => {
  const { pagina, step } = barra();
  const $ = creaDollaro(pagina);
  const $step = $('.step');
  assert.equal($step.length, 4);
  assert.equal($step[2], step[2]);
  assert.equal($(step[1])[0], step[1]);
  assert.equal($([step[0], step[3]])[1], step[3]);
  assert.equal($($step).length, 4);
  assert.equal($($step)[3], step[3]);
  for (const vuoto of ['.assente', null, undefined, []]) assert.equal($(vuoto).length, 0);
});

test('1. each passa indice ed elemento, imposta this e si ferma con false', () => {
  const { pagina, step } = barra();
  const $step = creaDollaro(pagina)('.step');
  const visti = [];
  const reso = $step.each(function f(i, el) {
    visti.push([i, el === this && el === step[i]]);
    return i < 2 ? undefined : false;
  });
  assert.deepEqual(visti, [[0, true], [1, true], [2, true]]);
  assert.equal(reso, $step);
});

test('1. un valore falso diverso da false non ferma each', () => {
  const { pagina } = barra();
  let giri = 0;
  creaDollaro(pagina)('.step').each(() => { giri += 1; return 0; });
  assert.equal(giri, 4);
});

test('1. la catena agisce su tutti gli elementi e restituisce la stessa collezione', () => {
  const { pagina, step } = barra();
  const $step = creaDollaro(pagina)('.step');
  assert.equal($step.addClass('a').removeClass('step').toggleClass('b').text('x').data('n', 1), $step);
  for (const s of step) {
    assert.ok(s.matches('.a.b') && !s.matches('.step'));
    assert.equal(s.textContent, 'x');
  }
});

test('1. toggleClass inverte elemento per elemento; con stato, impone', () => {
  const { pagina, step } = barra();
  const $step = creaDollaro(pagina)('.step');
  const accesi = () => step.map((s) => Number(s.matches('.on'))).join('');
  step[1].classList.add('on');
  assert.equal(($step.toggleClass('on'), accesi()), '1011');
  assert.equal(($step.toggleClass('on', true), accesi()), '1111');
  assert.equal(($step.toggleClass('on', false), accesi()), '0000');
});

test('1. hasClass guarda tutta la collezione e risponde con un booleano', () => {
  const { pagina, step } = barra();
  const $ = creaDollaro(pagina);
  step[3].classList.add('on');
  assert.equal($('.step').hasClass('on'), true);
  assert.equal($('.step').hasClass('off'), false);
  assert.equal($(null).hasClass('on'), false);
});

test('1. text legge il primo e scrive in tutti, anche stringa vuota e zero', () => {
  const { pagina, step } = barra();
  const $ = creaDollaro(pagina);
  step[0].textContent = 'uno';
  step[1].textContent = 'due';
  assert.equal($('.step').text(), 'uno');
  $('.step').text(0);
  assert.deepEqual(step.map((s) => s.textContent), ['0', '0', '0', '0']);
  $('.step').text('');
  assert.equal(step[2].textContent, '');
  assert.equal($(null).text(), undefined);
});

test('1. find cerca dentro ogni elemento, senza ripetizioni e senza toccare la partenza', () => {
  const foglia = e('i', 'x');
  const pagina = e('body', '', e('div', 'g', e('div', 'g', foglia)), e('i', 'x'));
  const $ = creaDollaro(pagina);
  const $g = $('.g');
  const $x = $g.find('.x');
  assert.equal($x.length, 1);
  assert.equal($x[0], foglia);
  assert.equal($g.length, 2);
  $x.addClass('trovato');
  assert.equal($g.hasClass('trovato'), false);
});

test('1. data appartiene all\'elemento, non alla collezione', () => {
  const { pagina, step } = barra();
  const $ = creaDollaro(pagina);
  $('.step').data('n', 7);
  $(step[1]).data('n', 0).data('acceso', false);
  assert.equal($(step[0]).data('n'), 7);
  assert.equal($(step[1]).data('n'), 0);
  assert.equal($(step[1]).data('acceso'), false);
  assert.equal($(step[2]).data('acceso'), undefined);
  assert.equal($('.dot').data('n'), undefined);
  assert.equal($(null).data('n'), undefined);
});

test('1. un plugin in $.fn vale anche per le collezioni già create', () => {
  const { pagina, step } = barra();
  const $ = creaDollaro(pagina);
  const $step = $('.step');
  $.fn.accendi = function accendi() { return this.addClass('on'); };
  assert.equal($step.accendi(), $step);
  assert.ok(step.every((s) => s.matches('.on')));
  assert.equal(Object.hasOwn($step, 'accendi'), false);
});

/* ── Esercizio 2: un $ minimo, così non dipende dal primo ────────────────── */

function dollaro() {
  const $ = (...elementi) => Object.assign(Object.create($.fn), { elementi });
  $.fn = { each(f) { this.elementi.forEach((el, i) => f.call(el, i, el)); return this; } };
  aggiungiEventi($);
  return $;
}

/** Un gestore che annota il proprio nome e l'elemento su cui gira. */
const annota = (diario, nome, extra) => function gestore(evento) {
  diario.push([nome, this]);
  extra?.(evento);
};
const nomi = (diario) => diario.map((d) => d[0]);

test('2. un gestore diretto vede i clic propri e dei discendenti', () => {
  const { bar, dot } = barra();
  const $ = dollaro();
  const diario = [];
  const $bar = $(bar);
  assert.equal($bar.on('click', annota(diario, 'bar')), $bar);
  scatena(bar);
  scatena(dot[0]);
  scatena(dot[0], 'input');
  assert.deepEqual(diario, [['bar', bar], ['bar', bar]]);
});

test('2. la delega risale dal bersaglio: un clic sul punto vale per il tasto', () => {
  const { bar, dot, step } = barra();
  const diario = [];
  dollaro()(bar).on('click', '.step', annota(diario, 'step'));
  scatena(dot[2]);
  scatena(step[1]);
  scatena(bar);
  assert.deepEqual(diario, [['step', step[2]], ['step', step[1]]]);
  assert.ok(step.every((s) => s.ascoltatori.length === 0), 'nessun ascoltatore sui singoli tasti');
});

test('2. un tasto aggiunto dopo funziona senza altre registrazioni', () => {
  const { bar } = barra();
  const diario = [];
  dollaro()(bar).on('click', '.step', annota(diario, 'step'));
  const nuovo = e('div', 'step');
  bar.append(nuovo);
  scatena(nuovo);
  assert.deepEqual(diario, [['step', nuovo]]);
});

test('2. il contenitore non corrisponde mai al proprio selettore', () => {
  const interno = e('div', 'g');
  const esterno = e('div', 'g', interno);
  const oltre = e('div', 'g', esterno);
  const diario = [];
  dollaro()(esterno).on('click', '.g', annota(diario, 'g'));
  scatena(interno);
  scatena(esterno);
  assert.deepEqual(diario, [['g', interno]]);
  assert.equal(oltre.ascoltatori.length, 0);
});

test('2. si parte dal nodo più interno, qualunque sia l\'ordine di registrazione', () => {
  const { bar, dot } = barra();
  const diario = [];
  dollaro()(bar)
    .on('click', annota(diario, 'bar'))
    .on('click', '.step', annota(diario, 'step'))
    .on('click', '.dot', annota(diario, 'dot'));
  scatena(dot[0]);
  assert.deepEqual(nomi(diario), ['dot', 'step', 'bar']);
});

test('2. stopPropagation ferma i nodi più esterni, non gli altri gestori dello stesso nodo', () => {
  const { bar, dot, pagina } = barra();
  const $ = dollaro();
  const diario = [];
  $(pagina).on('click', annota(diario, 'pagina'));
  $(bar)
    .on('click', annota(diario, 'bar'))
    .on('click', '.step', annota(diario, 'step'))
    .on('click', '.dot', annota(diario, 'dot1', (ev) => ev.stopPropagation()))
    .on('click', '.dot', annota(diario, 'dot2'));
  scatena(dot[0]);
  assert.deepEqual(nomi(diario), ['dot1', 'dot2']);
});

test('2. stopPropagation dal tasto ferma il contenitore', () => {
  const { bar, dot } = barra();
  const diario = [];
  dollaro()(bar)
    .on('click', annota(diario, 'bar'))
    .on('click', '.step', annota(diario, 'step', (ev) => ev.stopPropagation()))
    .on('click', '.dot', annota(diario, 'dot'));
  scatena(dot[0]);
  assert.deepEqual(nomi(diario), ['dot', 'step']);
});

test('2. un clic fermato prima del contenitore non arriva alla delega', () => {
  const { bar, dot, step } = barra();
  const diario = [];
  dollaro()(bar).on('click', '.step', annota(diario, 'step'));
  step[0].addEventListener('click', (ev) => ev.stopPropagation());
  scatena(dot[0]);
  scatena(dot[1]);
  assert.deepEqual(diario, [['step', step[1]]]);
});

test('2. off rispetta tipo e spazio dei nomi', () => {
  const { bar } = barra();
  const $bar = dollaro()(bar);
  const diario = [];
  const prova = () => { diario.length = 0; scatena(bar); scatena(bar, 'input'); return nomi(diario).join(); };
  $bar.on('click', annota(diario, 'c')).on('click.a', annota(diario, 'ca'))
    .on('click.b', annota(diario, 'cb')).on('input.a', annota(diario, 'ia')).on('input.b', annota(diario, 'ib'));
  assert.equal(prova(), 'c,ca,cb,ia,ib');
  assert.equal(($bar.off('click.b'), prova()), 'c,ca,ia,ib');
  assert.equal($bar.off('.a'), $bar);
  assert.equal(prova(), 'c,ib');
  $bar.on('click.z', annota(diario, 'cz'));
  assert.equal(($bar.off('click'), prova()), 'ib');
});

test('2. off toglie anche i gestori delegati, e solo sugli elementi della collezione', () => {
  const uno = barra();
  const due = barra();
  const $ = dollaro();
  const diario = [];
  $(uno.bar, due.bar).on('click.m', '.step', annota(diario, 'step'));
  $(uno.bar).off('.m');
  scatena(uno.dot[0]);
  scatena(due.dot[0]);
  assert.deepEqual(diario, [['step', due.step[0]]]);
});

test('2. togliere gestori durante l\'evento vale dal successivo', () => {
  const { bar } = barra();
  const $bar = dollaro()(bar);
  const diario = [];
  $bar.on('click', annota(diario, 'primo', () => $bar.off('click'))).on('click', annota(diario, 'secondo'));
  scatena(bar);
  assert.deepEqual(nomi(diario), ['primo', 'secondo']);
  scatena(bar);
  assert.equal(diario.length, 2);
});

/* ── I due esercizi insieme ──────────────────────────────────────────────── */

test('1 e 2. un plugin con delega governa due barre indipendenti', () => {
  const uno = barra();
  const due = barra();
  const $ = creaDollaro(e('html', '', uno.pagina, due.pagina));
  aggiungiEventi($);
  $.fn.passi = function passi() {
    return this.on('click.passi', '.step', function clic() { $(this).find('.dot').toggleClass('clicked'); });
  };
  $('.bar').passi().addClass('pronta');
  scatena(uno.dot[2]);
  scatena(due.step[0]);
  const accesi = (m) => m.dot.map((d) => Number(d.matches('.clicked'))).join('');
  assert.deepEqual([accesi(uno), accesi(due)], ['0010', '1000']);
  assert.ok(uno.bar.matches('.pronta') && due.bar.matches('.pronta'));
});
