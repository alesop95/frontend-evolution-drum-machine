/*
 * Il criterio dell'incremento 7 in un browser vero, senza dipendenze: si parla a Chromium col suo
 * protocollo di diagnostica. Prima `npm run build`, poi
 *   node prove/browser/misura.mjs <chrome-headless-shell.exe> [cartella dist della tappa 9]
 * Con SVILUPPO=http://localhost:3022 e `npm run dev` avviato guarda soltanto gli avvisi di hydration:
 * nella build React li riduce a un codice, in sviluppo li scrive per intero.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as attendi } from 'node:timers/promises';
import { MODELLI } from '../../src/dominio/brano.ts';
import { OUT, servi } from './servi.mjs';

const [, , eseguibile, distTappa9] = process.argv;
if (!eseguibile) throw new Error('Manca il percorso di chrome-headless-shell');
const SVILUPPO = process.env.SVILUPPO;
const PORTA = 4623;
const DIAGNOSTICA = 9382;
const NUOVO = SVILUPPO ?? `http://127.0.0.1:${PORTA}`;
const TAPPA9 = `http://127.0.0.1:${PORTA + 1}`;

let traffico = [];
const annota = (percorso, byte) => traffico.push({ percorso, byte });
const server = [servi(OUT, PORTA, annota), ...(distTappa9 ? [servi(distTappa9, PORTA + 1, annota)] : [])];

const profilo = await mkdtemp(join(tmpdir(), 'misura-next-'));
const browser = spawn(eseguibile, [
  `--remote-debugging-port=${DIAGNOSTICA}`, `--user-data-dir=${profilo}`, '--mute-audio', '--no-first-run',
  '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });
// Senza browser le risposte attese non arrivano più, e i server terrebbero aperto il processo per sempre.
const interrotto = () => { console.error('Il browser è terminato prima delle misure'); process.exit(1); };
browser.once('exit', interrotto);

async function collega() {
  for (let i = 0; i < 60; i++) {
    await attendi(250);
    try {
      const pagine = await (await fetch(`http://127.0.0.1:${DIAGNOSTICA}/json`)).json();
      const pagina = pagine.find((p) => p.type === 'page');
      if (pagina) return new WebSocket(pagina.webSocketDebuggerUrl);
    } catch { /* il browser sta ancora partendo */ }
  }
  throw new Error('Il browser non risponde');
}

const attese = new Map();
let numero = 0;
let avvisi = [];
let ws;
const comanda = (method, params = {}) => new Promise((risolvi, rifiuta) => {
  attese.set(++numero, ({ result, error }) => (error ? rifiuta(new Error(`${method}: ${error.message}`)) : risolvi(result)));
  ws.send(JSON.stringify({ id: numero, method, params }));
});
const valuta = async (corpo) => {
  const { result, exceptionDetails } = await comanda('Runtime.evaluate', {
    expression: `(async () => { ${corpo} })()`, awaitPromise: true, returnByValue: true, userGesture: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception.description);
  return result.value;
};
const testoDi = (m) => {
  const { method, params: p } = m;
  if (method === 'Runtime.exceptionThrown') return p.exceptionDetails.exception?.description ?? p.exceptionDetails.text;
  if (method === 'Log.entryAdded' && ['error', 'warning'].includes(p.entry.level)) return p.entry.text;
  if (method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(p.type)) return p.args.map((a) => a.value ?? a.description).join(' ');
  return null;
};

/* Iniettato prima della pagina: conta i contesti audio e le sorgenti avviate. */
const SPIE = `
  window.contesti = 0; window.colpi = 0;
  const Vero = window.AudioContext;
  if (Vero) window.AudioContext = class extends Vero { constructor(...a) { super(...a); contesti++; } };
  const avvia = AudioScheduledSourceNode.prototype.start;
  AudioScheduledSourceNode.prototype.start = function (...a) { colpi++; return avvia.apply(this, a); };
  window.aspetta = (ms) => new Promise((r) => setTimeout(r, ms));
  window.finoA = async (cosa, vero) => {
    for (const da = performance.now(); !vero(); await aspetta(10)) if (performance.now() - da > 10_000) throw new Error('mai arrivato: ' + cosa);
  };
  window.clicca = (selettore, nome) => {
    const trovato = [...document.querySelectorAll(selettore)].find((e) => (e.getAttribute('aria-label') ?? e.textContent) === nome);
    if (!trovato) throw new Error('non c\\'è: ' + nome);
    trovato.click();
  };
  window.premi = (nome) => clicca('button', nome);
  window.vai = (nome) => clicca('nav a', nome);
  window.stato = () => ({
    ritmo: document.querySelector('[aria-current=page]')?.textContent, titolo: document.title,
    tempo: document.querySelector('.cursore input')?.value, comando: document.querySelector('.primario')?.textContent,
    testina: document.querySelectorAll('.testina').length, contesti, colpi,
  });`;

const apri = async (indirizzo) => {
  await comanda('Page.navigate', { url: 'about:blank' });
  avvisi = [];
  traffico = [];
  await comanda('Page.navigate', { url: indirizzo });
  await attendi(SVILUPPO ? 6000 : 1500);
};
const esiti = [];
const controlla = (nome, riuscito, misura) => {
  esiti.push(riuscito);
  console.log(`${riuscito ? 'ok    ' : 'FALLITO'} ${nome}: ${misura}`);
};
const RITMI = MODELLI.map(({ nome, brano }) => ({ nome, brano, slug: nome.toLowerCase().replaceAll(' ', '-') }));
const sequenza = (brano) => brano.tracce.map((t) => t.passi.join('')).join(' ');
const LEGGI = `return { h1: document.querySelector('h1').textContent, titolo: document.title,
  sequenza: Array.from({ length: 6 }, (_, r) => [...document.querySelectorAll('[data-riga="' + r + '"]')].map((b) => b.dataset.intensita).join('')).join(' '),
  visibili: [...document.querySelectorAll('.passo')].filter((b) => b.getBoundingClientRect().width > 0).length }`;

async function senzaJavaScript() {
  await comanda('Emulation.setScriptExecutionDisabled', { value: true });
  for (const { slug, nome, brano } of RITMI) {
    await apri(`${NUOVO}/${slug}/`);
    const m = await valuta(LEGGI);
    const js = traffico.filter((t) => t.percorso.endsWith('.js')).length;
    controlla(`senza JavaScript, ${slug}`, m.h1 === 'Drum machine' && m.titolo.startsWith(nome) && m.sequenza === sequenza(brano) && m.visibili === 96 && js === 0,
      `"${m.titolo}", ${m.visibili} passi visibili, sequenza ${m.sequenza === sequenza(brano) ? 'uguale al modello' : m.sequenza}, script scaricati ${js}`);
  }
  await comanda('Emulation.setScriptExecutionDisabled', { value: false });
}

/* Ogni pagina si apre con il ritmo di un'altra salvato sotto il suo nome. */
async function hydration() {
  for (const [i, { slug }] of RITMI.entries()) {
    const altro = RITMI[(i + 1) % RITMI.length].brano;
    for (const salvato of [null, JSON.stringify(altro)]) {
      await apri(`${NUOVO}/`);
      await valuta(`localStorage.clear(); if (${salvato !== null}) localStorage.setItem('drum-machine/brano/v1/${slug}', ${JSON.stringify(salvato)})`);
      await apri(`${NUOVO}/${slug}/`);
      const m = await valuta(`${LEGGI.replace('return {', 'return { tempo: stato().tempo, archivio: JSON.stringify({ ...localStorage }),')}`);
      const atteso = salvato === null ? RITMI[i].brano : altro;
      const intatto = m.archivio === JSON.stringify(salvato === null ? {} : { [`drum-machine/brano/v1/${slug}`]: salvato });
      controlla(`apertura di ${slug}, ${salvato === null ? 'archivio vuoto' : 'brano salvato diverso'}`,
        avvisi.length === 0 && m.sequenza === sequenza(atteso) && Number(m.tempo) === atteso.bpm && intatto,
        `avvisi ${avvisi.length}, tempo ${m.tempo}, archivio ${intatto ? 'intatto' : m.archivio}${avvisi.length ? `\n${avvisi.join('\n').slice(0, 1500)}` : ''}`);
    }
  }
}

async function navigazione() {
  await apri(`${NUOVO}/`);
  await valuta(`localStorage.clear()`);
  const anticipati = traffico.filter((t) => t.percorso.endsWith('.txt'));
  controlla('anticipo dei ritmi dall\'indice', avvisi.length === 0 && RITMI.every(({ slug }) => anticipati.some((t) => t.percorso.startsWith(`/${slug}/`) && t.percorso.endsWith('__PAGE__.txt'))),
    `${anticipati.length} file, ${(anticipati.reduce((s, t) => s + t.byte, 0) / 1000).toFixed(2)} kB, ${avvisi.length} avvisi ${avvisi.join(' | ')}`);
  await apri(`${NUOVO}/boom-bap/`);
  const m = await valuta(`
    window.stessaPagina = true;
    premi('Silenzia Kick'); premi('Avvia');
    await finoA('la testina', () => stato().testina === 1);
    // Chi clicca ha il collegamento davanti, e Next lo ha già anticipato: senza, il titolo arriva dopo l'annuncio.
    document.querySelector('nav').scrollIntoView(); await aspetta(500);
    vai('Clave 3-2');
    await finoA('la pagina nuova', () => stato().ritmo === 'Clave 3-2');
    await aspetta(100);
    const arrivo = stato(), focus = document.activeElement.tagName;
    await aspetta(500);
    const dopo = stato(), annuncio = document.querySelector('next-route-announcer')?.shadowRoot?.textContent;
    premi('Avvia');
    await finoA('la testina', () => stato().testina === 1);
    const riavvio = stato();
    history.back();
    await finoA('il ritorno', () => stato().ritmo === 'Boom bap');
    await aspetta(100);
    return { arrivo, dopo, riavvio, focus, annuncio, ritorno: stato(), muta: document.querySelector('[aria-label="Silenzia Kick"]').getAttribute('aria-pressed'),
      chiavi: Object.keys(localStorage).join(' '), stessaPagina: window.stessaPagina === true }`);
  controlla('da un ritmo che suona a un altro', m.stessaPagina && m.arrivo.titolo.startsWith('Clave') && m.arrivo.tempo === '104' && m.dopo.comando === 'Avvia' && m.dopo.testina === 0 && m.dopo.colpi === m.arrivo.colpi,
    `"${m.arrivo.titolo}", ${m.arrivo.tempo} bpm, comando ${m.dopo.comando}, colpi nei 500 ms dopo l'arrivo ${m.dopo.colpi - m.arrivo.colpi}, focus su ${m.focus}`);
  controlla('annuncio della pagina nuova', m.annuncio === m.arrivo.titolo, `"${m.annuncio}"`);
  controlla('contesti audio dopo due pagine suonate', m.riavvio.contesti === 1 && m.riavvio.colpi > m.dopo.colpi, `${m.riavvio.contesti}`);
  controlla('ritorno con Indietro', m.ritorno.tempo === '88' && m.ritorno.comando === 'Avvia' && m.muta === 'true' && m.chiavi === 'drum-machine/brano/v1/boom-bap',
    `${m.ritorno.tempo} bpm, fermo, Kick ancora muta ${m.muta}, voci in archivio: ${m.chiavi}`);
  controlla('console durante la navigazione', avvisi.length === 0, `${avvisi.length} avvisi ${avvisi.join(' | ')}`);
}

async function inesistente() {
  const risposta = await fetch(`${NUOVO}/samba/`);
  await apri(`${NUOVO}/samba/`);
  const m = await valuta(`return { titolo: document.title, testo: document.querySelector('.testata p')?.textContent, mete: [...document.querySelectorAll('nav a')].map((a) => a.getAttribute('href')).join(' ') }`);
  controlla('indirizzo inesistente', risposta.status === 404 && m.testo === 'Questo indirizzo non esiste.' && m.mete === RITMI.map((r) => `/${r.slug}/`).join(' '), `stato ${risposta.status}, "${m.titolo}", collegamenti ${m.mete}`);
}

async function peso() {
  await comanda('Network.setCacheDisabled', { cacheDisabled: true });
  const pesa = async (nome, indirizzo) => {
    await apri(indirizzo);
    const somma = (prova) => traffico.filter((t) => prova(t.percorso)).reduce((s, t) => s + t.byte, 0) / 1000;
    const js = traffico.filter((t) => t.percorso.endsWith('.js'));
    console.log(`       ${nome}: JavaScript ${somma((p) => p.endsWith('.js')).toFixed(2)} kB in ${js.length} file (${js.map((t) => (t.byte / 1000).toFixed(1)).join(' + ')}), HTML ${somma((p) => p.endsWith('/')).toFixed(2)}, CSS ${somma((p) => p.endsWith('.css')).toFixed(2)}, pagine anticipate ${somma((p) => p.endsWith('.txt')).toFixed(2)}`);
  };
  console.log('peso   gzip, kB da 1000 byte, cache spenta');
  if (distTappa9) await pesa('tappa 9', `${TAPPA9}/`);
  await pesa('ritmo', `${NUOVO}/quattro-quarti/`);
  await pesa('indice, macchina solo anticipata', `${NUOVO}/`);
}

/* Dalla testata al piede compreso: ciò che la tappa 9 mostra. Sotto, qui, ci sono i collegamenti. */
async function aspetto() {
  for (const larghezza of [1200, 390]) {
    await comanda('Emulation.setDeviceMetricsOverride', { width: larghezza, height: 1000, deviceScaleFactor: 1, mobile: false });
    // La navigazione ha lasciato una versione modificata di Boom bap: il confronto parte dai ritmi com'erano.
    await apri(`${NUOVO}/`);
    await valuta(`localStorage.clear()`);
    for (const { slug, nome, brano } of RITMI) {
      await apri(`${TAPPA9}/`);
      await valuta(`localStorage.setItem('drum-machine/brano/v1', ${JSON.stringify(JSON.stringify(brano))})`);
      const foto = [];
      for (const indirizzo of [`${TAPPA9}/`, `${NUOVO}/${slug}/`]) {
        await apri(indirizzo);
        const height = await valuta(`return document.querySelector('.piede').getBoundingClientRect().bottom`);
        const { data } = await comanda('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: larghezza, height, scale: 1 } });
        foto.push(data);
      }
      const m = await valuta(`
        const [a, b] = await Promise.all(${JSON.stringify(foto)}.map(async (dati) => {
          const i = new Image(); i.src = 'data:image/png;base64,' + dati; await i.decode();
          const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d');
          c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height);
        }));
        const p = new Uint32Array(a.data.buffer), q = new Uint32Array(b.data.buffer);
        return { a: a.width + 'x' + a.height, b: b.width + 'x' + b.height, diversi: p.reduce((n, v, i) => n + (v !== q[i]), 0) }`);
      controlla(`aspetto a ${larghezza} px, ${nome}`, m.a === m.b && m.diversi === 0, `${m.diversi} pixel diversi su ${m.a}${m.a === m.b ? '' : `, contro ${m.b}`}`);
    }
  }
  await comanda('Emulation.clearDeviceMetricsOverride');
}

try {
  ws = await collega();
  await new Promise((r) => { ws.onopen = r; });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { attese.get(m.id)?.(m); attese.delete(m.id); return; }
    const testo = testoDi(m);
    if (testo !== null) avvisi.push(testo);
  };
  for (const dominio of ['Page', 'Runtime', 'Log', 'Network']) await comanda(`${dominio}.enable`);
  await comanda('Page.addScriptToEvaluateOnNewDocument', { source: SPIE });
  if (SVILUPPO) {
    await apri(`${NUOVO}/`);
    await hydration();
  } else {
    await senzaJavaScript();
    await hydration();
    await navigazione();
    await inesistente();
    await peso();
    if (distTappa9) await aspetto();
  }
} finally {
  ws?.close();
  browser.off('exit', interrotto);
  const uscito = new Promise((r) => { browser.once('exit', r); });
  browser.kill();
  await uscito;
  for (const s of server) { s.closeAllConnections(); s.close(); }
  await rm(profilo, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
console.log(`${esiti.filter(Boolean).length} controlli riusciti su ${esiti.length}`);
process.exitCode = esiti.every(Boolean) ? 0 : 1;
