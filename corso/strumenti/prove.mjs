// Per ogni laboratorio: con SOLUZIONE=1 la prova deve passare, senza deve fallire.
// Uso: node strumenti/prove.mjs [cartella-dei-laboratori]
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CORSO } from './comune.mjs';

const radice = resolve(process.argv[2] ?? join(CORSO, 'laboratori'));
const LIMITE_MS = 20_000;
const IN_PARALLELO = 3;

// Il file si esegue direttamente, senza `node --test`: resta un solo processo, che il limite
// di tempo può chiudere anche se è in un ciclo infinito.
function esegui(cartella, soluzione) {
  const env = { ...process.env };
  delete env.SOLUZIONE;
  delete env.NODE_TEST_CONTEXT;
  if (soluzione) env.SOLUZIONE = '1';
  return new Promise((fatto) => {
    const figlio = spawn(process.execPath, ['--test-reporter=tap', 'prova.test.mjs'], { cwd: cartella, env, windowsHide: true });
    let testo = '';
    let scaduto = false;
    figlio.stdout.on('data', (d) => { testo += d; });
    figlio.stderr.on('data', (d) => { testo += d; });
    const orologio = setTimeout(() => { scaduto = true; figlio.kill('SIGKILL'); }, LIMITE_MS);
    figlio.on('error', (e) => { testo += e.message; });
    figlio.on('close', (codice) => {
      clearTimeout(orologio);
      const conta = (nome) => Number(testo.match(new RegExp(`^# ${nome} (\\d+)\\r?$`, 'm'))?.[1] ?? 0);
      fatto({ codice, scaduto, testo, prove: conta('tests'), passate: conta('pass'), fallite: conta('fail') + conta('cancelled') });
    });
  });
}

function giudica(r, soluzione) {
  if (r.scaduto) return `bloccata: superati ${LIMITE_MS / 1000} s`;
  if (!r.prove) return `nessuna prova eseguita (uscita ${r.codice})`;
  if (soluzione) return r.codice === 0 && r.passate > 0 && !r.fallite ? null : `${r.fallite} prove fallite su ${r.prove}`;
  return r.fallite > 0 ? null : "l'esercizio passa senza essere stato svolto";
}

const laboratori = existsSync(radice)
  ? readdirSync(radice, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
  : [];
const esiti = new Map(laboratori.map((l) => [l, {}]));
const coda = [];
for (const l of laboratori) {
  const mancano = ['esercizio.mjs', 'soluzione.mjs', 'prova.test.mjs'].filter((f) => !existsSync(join(radice, l, f)));
  if (mancano.length) esiti.get(l).mancano = mancano;
  else coda.push([l, true], [l, false]);
}
await Promise.all(Array.from({ length: IN_PARALLELO }, async () => {
  while (coda.length) {
    const [l, soluzione] = coda.shift();
    const r = await esegui(join(radice, l), soluzione);
    esiti.get(l)[soluzione ? 'soluzione' : 'esercizio'] = { ...r, problema: giudica(r, soluzione) };
  }
}));

let rotti = 0;
for (const [l, e] of esiti) {
  const problemi = e.mancano
    ? [`mancano ${e.mancano.join(', ')}`]
    : [e.soluzione.problema && `soluzione: ${e.soluzione.problema}`, e.esercizio.problema && `esercizio: ${e.esercizio.problema}`].filter(Boolean);
  if (problemi.length) {
    rotti += 1;
    console.log(`ERRORE  ${l}: ${problemi.join('; ')}`);
    const r = e.soluzione?.problema ? e.soluzione : e.esercizio;
    const righe = (r?.testo ?? '').split('\n').filter((x) => /not ok|error:|Error/.test(x)).slice(0, 8);
    for (const x of righe) console.log(`        ${x.trim()}`);
  } else {
    console.log(`ok      ${l}: soluzione ${e.soluzione.passate}/${e.soluzione.prove}, esercizio da svolgere ${e.esercizio.fallite} fallite su ${e.esercizio.prove}`);
  }
}
console.log(laboratori.length
  ? `${laboratori.length} laboratori, ${rotti} con problemi.`
  : `Nessun laboratorio in ${radice}: niente è stato verificato.`);
process.exitCode = rotti || !laboratori.length ? 1 : 0;
