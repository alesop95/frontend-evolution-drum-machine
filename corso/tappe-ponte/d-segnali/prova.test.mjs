import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as moduli from 'node:module'; // registerHooks esiste da Node 22.15: importarlo per nome fermerebbe tutto
import { fileURLToPath } from 'node:url';
import * as regole from './src/regole.js';

/* Le regole pure: nessuna dipendenza, si provano sempre. */

test('motivo iniziale e giro dei sedici passi', () => {
  const accesi = regole.motivoIniziale().flatMap((acceso, i) => (acceso ? [i] : []));
  assert.deepEqual(accesi, [0, 2, 4, 6, 8, 10, 12, 14]);
  assert.equal(regole.passoSuccessivo(-1), 0);
  assert.equal(regole.passoSuccessivo(15), 0);
});

test('tempo e testi', () => {
  assert.equal(regole.intervalloMs(120), 500);
  assert.equal(regole.intervalloMs(200), 300);
  assert.equal(regole.contatore(true, 8), 'STEP 09');
  assert.equal(regole.contatore(false, 8), 'STEP —');
  const fermo = { inRiproduzione: false, bpm: 90, fermata: false, audioPronto: false };
  assert.equal(regole.messaggio(fermo), 'Click PLAY to start');
  assert.equal(regole.messaggio({ ...fermo, audioPronto: true }), 'Web Audio API active');
  assert.equal(regole.messaggio({ ...fermo, audioPronto: true, fermata: true }), 'Stopped');
  assert.equal(regole.messaggio({ ...fermo, inRiproduzione: true }), 'Playing at 90 BPM');
});

/*
 * Lo stato vero contiene rune, che Node non conosce: un gancio di caricamento lo passa a compileModule,
 * come fa Vite. Serve Svelte installato; senza node_modules queste prove risultano saltate.
 */
const svelte = await import('svelte/compiler').catch(() => null);
let Macchina;
let grafo;
const leggibili = Boolean(svelte && moduli.registerHooks);
if (leggibili) {
  moduli.registerHooks({
    // Fuori dal browser 'svelte' risolve alla versione per il server, dove gli effetti non esistono.
    resolve: (nome, contesto, avanti) => avanti(nome, { ...contesto, conditions: [...contesto.conditions, 'browser'] }),
    load(url, contesto, avanti) {
      if (!url.endsWith('.svelte.js')) return avanti(url, contesto);
      const source = svelte.compileModule(readFileSync(fileURLToPath(url), 'utf8'), { generate: 'client', filename: fileURLToPath(url) }).js.code;
      return { format: 'module', source, shortCircuit: true };
    },
  });
  ({ Macchina } = await import('./src/macchina.svelte.js'));
  grafo = await import('./prove/osserva.svelte.js');
}
const conSvelte = { skip: leggibili ? false : 'servono Svelte (npm install) e Node 22.15 o successivo' };

function nuova() {
  const suonati = [];
  let risvegli = 0;
  const macchina = new Macchina({ suona: (i) => suonati.push(i), risveglia: () => { risvegli += 1; } });
  return { macchina, suonati, risvegli: () => risvegli };
}
const accesi = (macchina) => macchina.passi.flatMap((acceso, i) => (acceso ? [i] : []));

test('il passo si alterna e suona solo quando si accende', conSvelte, () => {
  const { macchina, suonati, risvegli } = nuova();
  macchina.alternaPasso(1);
  macchina.alternaPasso(1);
  assert.deepEqual(suonati, [1]);
  assert.equal(risvegli(), 2);
  assert.equal(macchina.messaggio, 'Web Audio API active');
});

test('il muto spegne i passi e li ripristina', conSvelte, () => {
  const { macchina } = nuova();
  const prima = accesi(macchina);
  macchina.alternaMuto();
  assert.deepEqual(accesi(macchina), []);
  macchina.alternaPasso(3); // come nella tappa 0, ciò che si accende da muti va perso
  assert.deepEqual(accesi(macchina), [3]);
  macchina.alternaMuto();
  assert.deepEqual(accesi(macchina), prima);
  macchina.alternaPasso(0);
  macchina.alternaMuto();
  macchina.alternaMuto();
  assert.deepEqual(accesi(macchina), prima.slice(1), 'la copia non deve essere legata allo stato');
});

test('il cursore suona i passi accesi, e tace da muto', conSvelte, () => {
  const { macchina, suonati } = nuova();
  macchina.alternaRiproduzione();
  assert.equal(macchina.contatore, 'STEP 00');
  for (let i = 0; i < 16; i++) macchina.avanza();
  assert.deepEqual(suonati, [0, 2, 4, 6, 8, 10, 12, 14]);
  macchina.alternaMuto();
  macchina.alternaPasso(0);
  macchina.avanza();
  assert.deepEqual(suonati.slice(8), [0], 'solo l\'ascolto del clic, non lo scatto');
  macchina.alternaRiproduzione();
  assert.equal(macchina.corrente, -1);
  assert.equal(macchina.messaggio, 'Stopped');
});

test('un clic risveglia un solo osservatore su sedici', conSvelte, () => {
  const { macchina } = nuova();
  const { risvegliati, smonta, scarica } = grafo.osservaPassi(macchina);
  scarica();
  risvegliati.length = 0;
  macchina.alternaPasso(5);
  assert.deepEqual(risvegliati, [], 'gli effetti aspettano, non partono durante la scrittura');
  scarica();
  assert.deepEqual(risvegliati, [5]);
  macchina.avanza();
  scarica();
  assert.deepEqual(risvegliati, [5], 'il cursore non riguarda chi legge i passi');
  smonta();
});

test('destrutturare copia il valore e perde il segnale', conSvelte, () => {
  const { macchina } = nuova();
  const { bpm } = macchina;
  macchina.bpm = 180;
  assert.equal(bpm, 120);
  assert.equal(macchina.bpm, 180);
  assert.equal(macchina.intervallo, 333);
});
