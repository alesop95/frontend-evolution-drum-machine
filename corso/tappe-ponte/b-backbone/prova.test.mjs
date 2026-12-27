// Modelli e orologio in Node, senza DOM. Uso: node --test prova.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Sono script classici: si eseguono nell'ordine di index.html, con i globali al posto dei moduli.
for (const f of ['librerie/underscore-min.js', 'librerie/backbone-min.js', 'js/modelli.js', 'js/orologio.js']) {
  vm.runInThisContext(readFileSync(new URL(f, import.meta.url), 'utf8'), { filename: f });
}
const { Macchina, Orologio } = globalThis.Tamburo;

const accesi = (m) => m.passi.filter((p) => p.get('acceso')).map((p) => p.get('indice'));
const attivi = (m) => m.passi.filter((p) => p.get('attivo')).map((p) => p.get('indice'));
const registra = (oggetto) => { const v = []; oggetto.on('all', (nome) => v.push(nome)); return v; };

test('stato iniziale della tappa 0', () => {
  const m = new Macchina();
  assert.equal(m.passi.length, 16);
  assert.deepEqual(accesi(m), [0, 2, 4, 6, 8, 10, 12, 14]);
  assert.deepEqual(attivi(m), [0]);
  assert.equal(m.messaggio(), 'Click PLAY to start');
});

test('accendere un passo avvisa una volta sola e solo quel passo', () => {
  const m = new Macchina();
  const eventi = registra(m.passi);
  m.passi.at(1).tocca();
  assert.deepEqual(eventi, ['change:acceso', 'change', 'tocco']);
  assert.deepEqual(accesi(m), [0, 1, 2, 4, 6, 8, 10, 12, 14]);
});

test('un avanzamento cambia due passi e torna a capo', () => {
  const m = new Macchina();
  const eventi = registra(m.passi);
  m.avanza();
  assert.deepEqual(eventi, ['change:attivo', 'change', 'change:attivo', 'change']);
  assert.deepEqual(attivi(m), [1]);
  m.set('passoAttivo', 15);
  m.avanza();
  assert.deepEqual(attivi(m), [0]);
});

test('il tempo fuori intervallo è rifiutato e annunciato', () => {
  const m = new Macchina();
  const errori = [];
  m.on('invalid', (modello, errore) => errori.push(errore));
  for (const v of ['59', '201', 'abc', '']) assert.equal(m.cambiaTempo(v), false);
  assert.equal(m.get('tempo'), 120);
  assert.equal(errori.length, 4);
  assert.ok(m.cambiaTempo('200'));
  assert.equal(m.get('tempo'), 200);
});

test('il muto mette da parte il ritmo e lo ripristina intero', () => {
  const m = new Macchina();
  m.passi.at(1).tocca();
  const prima = accesi(m);
  m.alternaMuto();
  assert.deepEqual(accesi(m), []);
  m.passi.at(3).tocca();
  m.set('passoAttivo', 3);
  assert.equal(m.passoDaSuonare(), null);
  m.alternaMuto();
  assert.deepEqual(accesi(m), prima);
});

test('il muto non si scambia per un gesto', () => {
  const m = new Macchina();
  let tocchi = 0;
  m.passi.on('tocco', () => { tocchi++; });
  m.alternaMuto();
  m.alternaMuto();
  assert.equal(tocchi, 0);
});

test('da fermi non suona nulla, nemmeno l\'ultimo passo', () => {
  const m = new Macchina();
  m.passi.at(15).set('acceso', true);
  m.set('passoAttivo', -1);
  assert.equal(m.passoDaSuonare(), null);
  m.set('passoAttivo', 15);
  assert.equal(m.passoDaSuonare(), m.passi.at(15));
});

test('alla partenza nessuna spia vede uno stato a metà', () => {
  const m = new Macchina();
  const visti = [];
  m.on('change:inRiproduzione', () => visti.push(attivi(m).length));
  m.alternaRiproduzione();
  assert.deepEqual(visti, [0]);
  assert.equal(m.messaggio(), 'Playing at 120 BPM');
  m.alternaRiproduzione();
  assert.equal(m.messaggio(), 'Stopped');
});

test('l\'orologio segue il modello', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const m = new Macchina();
  const o = new Orologio(m);
  m.alternaRiproduzione();
  t.mock.timers.tick(500);
  assert.equal(m.get('passoAttivo'), 0);
  m.cambiaTempo(200);
  t.mock.timers.tick(299);
  assert.equal(m.get('passoAttivo'), 0);
  t.mock.timers.tick(1);
  assert.equal(m.get('passoAttivo'), 1);
  m.alternaRiproduzione();
  t.mock.timers.tick(3000);
  assert.equal(m.get('passoAttivo'), -1);
  m.alternaRiproduzione();
  o.spegni();
  t.mock.timers.tick(3000);
  assert.equal(m.get('passoAttivo'), -1);
  m.cambiaTempo(100);
  t.mock.timers.tick(3000);
  assert.equal(m.get('passoAttivo'), -1);
});
