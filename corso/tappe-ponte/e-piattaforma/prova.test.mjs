import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PASSI, pianifica } from '#macchina/pianificatore.js';
import { StatoMacchina } from '#macchina/stato.js';

const leggi = (nome) => readFileSync(new URL(nome, import.meta.url), 'utf8');
const accesi = (stato) => stato.passi.flatMap((acceso, i) => (acceso ? [i] : []));

test('stato: motivo iniziale e valori a riposo della tappa 0', () => {
  const stato = new StatoMacchina();
  assert.deepEqual(accesi(stato), [0, 2, 4, 6, 8, 10, 12, 14]);
  assert.deepEqual([stato.bpm, stato.muto, stato.inRiproduzione, stato.passo], [120, false, false, 0]);
});

test('stato: annuncia dopo la modifica e non consegna l\'array interno', () => {
  const stato = new StatoMacchina();
  const visti = [];
  stato.addEventListener('cambio', () => visti.push(stato.passi[1]));
  assert.equal(stato.inverti(1), true);
  assert.equal(stato.inverti(1), false);
  assert.deepEqual(visti, [true, false]);
  stato.passi[1] = true;
  assert.equal(stato.passi[1], false);
  assert.throws(() => stato.inverti(16), RangeError);
  assert.equal(visti.length, 2);
});

test('stato: il muto ripristina i passi di prima', () => {
  const stato = new StatoMacchina();
  stato.inverti(3);
  const prima = accesi(stato);
  stato.invertiMuto();
  assert.deepEqual(accesi(stato), []);
  stato.invertiMuto();
  assert.deepEqual(accesi(stato), prima);
});

test('stato: tempo nei limiti e testi di stato', () => {
  const stato = new StatoMacchina();
  stato.impostaBpm(500);
  assert.equal(stato.bpm, 200);
  assert.throws(() => stato.impostaBpm(NaN), RangeError);
  stato.avvia();
  assert.equal(stato.messaggio, 'Playing at 200 BPM');
  stato.impostaBpm(90);
  assert.equal(stato.messaggio, 'Playing at 90 BPM');
  stato.ferma();
  assert.deepEqual([stato.messaggio, stato.passo], ['Stopped', -1]);
  stato.raggiungi(5); // un fotogramma arrivato in ritardo non riaccende la testina
  assert.equal(stato.passo, -1);
});

test('stato: chiuso l\'audio, la scritta non lo dà per attivo', () => {
  const stato = new StatoMacchina();
  stato.segnalaAudio(true);
  assert.equal(stato.messaggio, 'Web Audio API active');
  stato.segnalaAudio(false);
  assert.deepEqual([stato.audioAttivo, stato.messaggio], [false, 'Click PLAY to start']);
  stato.avvia();
  stato.ferma();
  stato.segnalaAudio(false);
  assert.equal(stato.messaggio, 'Stopped');
});

test('pianificatore: sequenza intera con timer irregolare e tempo che cambia', () => {
  let cursore = { passo: 0, tempo: 0.05, bpm: 120, fino: 0 };
  const colpi = [];
  let adesso = 0;
  for (let i = 0; i < 4000; i++) {
    const bpm = 60 + ((Math.floor(i / 7) * 37) % 141);
    const esito = pianifica(cursore, { adesso, finestra: 0.12, bpm });
    cursore = esito.cursore;
    colpi.push(...esito.colpi);
    adesso += 0.005 + ((i * 31) % 90) / 1000;
  }
  assert.ok(colpi.length > 300);
  colpi.forEach((c, i) => assert.equal(c.passo, i % PASSI));
  for (let i = 1; i < colpi.length; i++) {
    const distanza = colpi[i].tempo - colpi[i - 1].tempo;
    assert.ok(distanza > 60 / 200 - 1e-9 && distanza < 1 + 1e-9, `distanza ${distanza}`);
  }
});

test('pianificatore: dopo una sospensione salta senza raffiche', () => {
  const { colpi } = pianifica({ passo: 0, tempo: 0, bpm: 120, fino: 0 }, { adesso: 10.1, finestra: 0.5, bpm: 120 });
  assert.deepEqual(colpi, [{ passo: 21 % PASSI, tempo: 10.5 }]);
});

/* Senza build nessuno strumento tiene allineati questi elenchi: lo fanno le prove che seguono. */

const pagina = leggi('index.html');
const moduli = readdirSync(new URL('js/', import.meta.url)).map((f) => `js/${f}`).sort();
const operaio = leggi('sw.js');
const inCache = [...operaio.match(/const FILE = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

test('style.css è quello della tappa 0', () => {
  assert.equal(leggi('style.css'), leggi('../../../step0_vanilla/step0_vanilla/style.css'));
});

test('ogni modulo è precaricato e sta nella cache', () => {
  const precaricati = [...pagina.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(precaricati.sort(), moduli);
  assert.deepEqual(inCache.filter((f) => f.startsWith('js/')).sort(), moduli);
});

test('la versione del service worker corrisponde ai file', () => {
  const impronta = createHash('sha256');
  // Le fine riga si uniformano: un editor che le converte non deve far cambiare versione.
  for (const f of inCache) impronta.update(leggi(f === './' ? 'index.html' : f).replaceAll('\r\n', '\n'));
  const attesa = impronta.digest('hex').slice(0, 12);
  const scritta = operaio.match(/const VERSIONE = '([^']*)'/)[1];
  assert.equal(scritta, attesa, `in sw.js scrivi: const VERSIONE = '${attesa}';`);
});
