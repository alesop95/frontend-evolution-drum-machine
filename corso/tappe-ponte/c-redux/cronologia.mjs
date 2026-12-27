/*
 * La cronologia delle azioni e il ritorno nel tempo, senza browser e senza librerie.
 * node cronologia.mjs
 */
import { avanza, avvia, commutaMuto, commutaPasso, ferma, impostaBpm } from './src/azioni/creatori.js';
import * as riduttori from './src/riduttori/index.js';

// combineReducers ridotto all'osso: ogni riduttore riceve la propria fetta di stato.
const riduci = (stato, azione) => Object.fromEntries(
  Object.entries(riduttori).map(([chiave, r]) => [chiave, r(stato[chiave], azione)]),
);
const rigioca = (azioni) => azioni.reduce(riduci, riduci({}, { type: '@@inizio' }));

const diario = [
  commutaPasso(1), impostaBpm(140), avvia(), avanza(), avanza(), commutaMuto(), commutaMuto(), ferma(),
];

function descrivi({ ritmo, trasporto }) {
  const griglia = ritmo.accesi.map((v) => (v ? 'x' : '.')).join('');
  return `${griglia}  ${trasporto.bpm} bpm  testina ${trasporto.passoAttivo}`;
}

console.log('Avanti, un\'azione alla volta');
for (let n = 0; n <= diario.length; n++) {
  const nome = n === 0 ? '(inizio)' : diario[n - 1].type;
  console.log(`${n}  ${nome.padEnd(14)} ${descrivi(rigioca(diario.slice(0, n)))}`);
}

console.log('\nIndietro alla 2: si rigiocano le prime due azioni');
console.log(`   ${descrivi(rigioca(diario.slice(0, 2)))}`);

console.log('\nLa storia senza la prima azione: le altre si riapplicano');
console.log(`   ${descrivi(rigioca(diario.slice(1)))}`);

const uguali = JSON.stringify(rigioca(diario)) === JSON.stringify(rigioca(diario));
console.log(`\nDue riletture dello stesso diario coincidono: ${uguali ? 'sì' : 'no'}`);
