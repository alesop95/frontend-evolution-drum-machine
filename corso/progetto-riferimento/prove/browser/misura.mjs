/*
 * I criteri che richiedono un browser vero, misurati su dist con Chromium senza finestra e senza
 * dipendenze: si parla al browser col suo protocollo di diagnostica. Prima `npm run build`, poi
 *   node prove/browser/misura.mjs <chrome-headless-shell.exe> [cartella dist della tappa 9]
 * La variabile SOLO restringe agli incrementi elencati, per esempio SOLO=2,5.
 * L'audio è muto (--mute-audio): il browser calcola tutto alla velocità reale ma non suona.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { setTimeout as attendi } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const [, , eseguibile, distTappa9] = process.argv;
if (!eseguibile) throw new Error('Manca il percorso di chrome-headless-shell');
const DIST = fileURLToPath(new URL('../../dist', import.meta.url));
const PORTA = 4581;
const PORTA_DIAGNOSTICA = 9381;
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

/* La build si serve da una sottocartella: così si vede anche se il percorso del processore è relativo. */
const richieste = [];
const server = createServer(async (richiesta, risposta) => {
  const percorso = new URL(richiesta.url, 'http://x').pathname;
  const [, radice, resto] = /^\/(nuovo|tappa9)\/(.*)$/.exec(percorso) ?? [];
  try {
    const file = normalize(join(radice === 'tappa9' ? distTappa9 : DIST, resto || 'index.html'));
    const dati = await readFile(file);
    richieste.push(`200 ${percorso}`);
    risposta.writeHead(200, { 'Content-Type': TIPI[extname(file)] ?? 'application/octet-stream' }).end(dati);
  } catch {
    richieste.push(`404 ${percorso}`);
    risposta.writeHead(404).end();
  }
}).listen(PORTA, '127.0.0.1');

const profilo = await mkdtemp(join(tmpdir(), 'misura-'));
const browser = spawn(eseguibile, [
  `--remote-debugging-port=${PORTA_DIAGNOSTICA}`, `--user-data-dir=${profilo}`, '--mute-audio', 'about:blank',
], { stdio: 'ignore' });
// Senza browser le risposte attese non arrivano più, e i server terrebbero aperto il processo per sempre.
const interrotto = () => { console.error('Il browser è terminato prima delle misure'); process.exit(1); };
browser.once('exit', interrotto);

async function collega() {
  for (let i = 0; i < 60; i++) {
    await attendi(250);
    try {
      const pagine = await (await fetch(`http://127.0.0.1:${PORTA_DIAGNOSTICA}/json`)).json();
      const pagina = pagine.find((p) => p.type === 'page');
      if (pagina) return new WebSocket(pagina.webSocketDebuggerUrl);
    } catch { /* il browser sta ancora partendo */ }
  }
  throw new Error('Il browser non risponde');
}

/*
 * Registratore iniettato prima della pagina: un secondo worklet in ascolto su ciò che arriva
 * all'uscita. Sta anch'esso sul thread audio, quindi registra pure mentre la pagina è bloccata.
 */
const REGISTRATORE = `
  const codice = "registerProcessor('registra', class extends AudioWorkletProcessor { process([i]) {" +
    " if (i[0]) this.port.postMessage({ t: currentTime, c: i[0].slice() }); return true; } })";
  if (!window.AudioWorklet) return; // about:blank non è un contesto sicuro
  const collega = AudioNode.prototype.connect, carica = AudioWorklet.prototype.addModule;
  window.blocchi = []; window.vietaProcessore = false;
  AudioWorklet.prototype.addModule = function (u, o) {
    return window.vietaProcessore && !String(u).startsWith('blob:') ? Promise.reject(new Error('vietato')) : carica.call(this, u, o);
  };
  AudioNode.prototype.connect = function (verso, ...altri) {
    if (this.context instanceof AudioContext && verso === this.context.destination) {
      const ctx = this.context; window.ctx = ctx;
      carica.call(ctx.audioWorklet, URL.createObjectURL(new Blob([codice], { type: 'text/javascript' }))).then(() => {
        const nodo = new AudioWorkletNode(ctx, 'registra');
        nodo.port.onmessage = (e) => window.blocchi.push(e.data);
        collega.call(this, nodo); window.registra = true;
      });
    }
    return collega.call(this, verso, ...altri);
  };
  // Un blocco perso lascia un buco: il posto viene dai tempi, non dal conto dei blocchi. Ogni tanto però due
  // blocchi di fila portano lo stesso tempo: il secondo va dopo il primo, non sopra.
  window.componi = (f) => {
    let fine = 0;
    const posti = blocchi.map((b) => { const da = Math.max(Math.round((b.t - blocchi[0].t) * f), fine); fine = da + 128; return da; });
    const c = new Float32Array(fine);
    blocchi.forEach((b, i) => c.set(b.c, posti[i]));
    return c;
  };
  window.aspetta = (ms) => new Promise((r) => setTimeout(r, ms));
  /* Con una scadenza: se la funzione misurata è rotta lo script deve dirlo, non restare fermo. */
  window.finoA = async (cosa, vero) => {
    for (const da = performance.now(); !vero(); await aspetta(5)) if (performance.now() - da > 10_000) throw new Error('mai arrivato: ' + cosa);
  };
  window.bottone = (n) => [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === n);
  /* Istanti in cui un colpo comincia: la prima volta oltre la soglia dopo un tratto più quieto. */
  window.attacchi = (campioni, frequenza, soglia, silenzio) => {
    const trovati = []; let ultimo = -Infinity;
    campioni.forEach((v, i) => { if (Math.abs(v) > soglia) { if (i - ultimo > silenzio * frequenza) trovati.push(i / frequenza); ultimo = i; } });
    return trovati;
  };`;

const mappaAttese = new Map();
let numero = 0;
let ws;
const comanda = (method, params = {}) => new Promise((risolvi) => {
  mappaAttese.set(++numero, risolvi);
  ws.send(JSON.stringify({ id: numero, method, params }));
});
const valuta = async (corpo) => {
  const { result } = await comanda('Runtime.evaluate', {
    expression: `(async () => { ${corpo} })()`, awaitPromise: true, returnByValue: true, userGesture: true,
  });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception.description);
  return result.result.value;
};
const apri = async (percorso) => {
  await comanda('Page.navigate', { url: 'about:blank' });
  await comanda('Page.navigate', { url: `http://127.0.0.1:${PORTA}${percorso}` });
  await attendi(1000);
};
const esiti = [];
const controlla = (nome, riuscito, misura) => {
  esiti.push(riuscito);
  console.log(`${riuscito ? 'ok    ' : 'FALLITO'} ${nome}: ${misura}`);
};

/* Nel formato con un pattern solo: lo apre la tappa 9, e nella pagina nuova ogni misura passa dalla migrazione. */
const tracce = (sola, passi, volume = 0.9) => ['kick', 'snare', 'hat', 'clap', 'tom', 'perc'].map((voce) => ({
  voce, volume, muta: false, passi: Array.from({ length: 16 }, (_, i) => (voce === sola ? passi[i] : 0)),
}));
const brano = (passi) => JSON.stringify({ bpm: 120, swing: 0, tracce: tracce('kick', passi) });
const dueBrani = (passi, volume) => {
  const vuoto = tracce('nessuna', []);
  return JSON.stringify({
    bpm: 120, swing: 0, sequenza: ['A', 'B'],
    pattern: { A: tracce('kick', passi, volume), B: tracce('snare', passi, volume), C: vuoto, D: vuoto },
  });
};
/* Il brano nuovo, se c'è, vince su quello vecchio: si parte sempre da un archivio vuoto. */
const semina = (json, versione = 1) => valuta(`localStorage.clear(); localStorage.setItem('drum-machine/brano/v${versione}', '${json}')`);
const QUATTRO = Array.from({ length: 16 }, (_, i) => (i % 4 === 0 ? 2 : 0));
const TUTTI = Array.from({ length: 16 }, () => 2);

async function gesto() {
  await apri('/nuovo/');
  await valuta(`localStorage.clear()`);
  await apri('/nuovo/');
  const topo = (type, x, y) => comanda('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: 1, clickCount: 1 });
  for (const [nome, etichetta] of [['Tempo', null], ['Volume Kick', 'Volume Kick']]) {
    const trova = etichetta ? `document.querySelector('[aria-label="${etichetta}"]')` : `document.querySelector('.cursore input')`;
    const { x, y, w } = await valuta(`const r = ${trova}.getBoundingClientRect(); return { x: r.x, y: r.y + r.height / 2, w: r.width }`);
    const valore = () => valuta(`return ${trova}.value`);
    const prima = await valore();
    // Il secondo rilascio avviene fuori dal cursore, come capita con la mano vera.
    for (const [da, a, fuori] of [[0.5, 0.6, 0], [0.6, 0.8, 60]]) {
      await topo('mousePressed', x + w * da, y);
      for (let i = 1; i <= 5; i++) await topo('mouseMoved', x + w * (da + ((a - da) * i) / 5), y + fuori);
      await topo('mouseReleased', x + w * a, y + fuori);
      if (a === 0.6) globalThis.primo = await valore();
    }
    const dopo = await valore();
    await valuta(`bottone('Annulla').click(); await aspetta(50)`);
    const uno = await valore();
    await valuta(`bottone('Annulla').click(); await aspetta(50)`);
    const due = await valore();
    controlla(`1. gesto col puntatore, ${nome}`, uno === globalThis.primo && due === prima && dopo !== uno, `${prima} > ${globalThis.primo} > ${dopo}, Annulla ${uno}, Annulla ${due}`);
  }
}

/* Un tasto vero, che passa dal browser: `altro` porta autoRepeat e modifiers (2 è Ctrl). */
async function tasto(key, altro = {}) {
  const comune = { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, windowsVirtualKeyCode: key === 'Enter' ? 13 : key.toUpperCase().charCodeAt(0), ...altro };
  const text = altro.modifiers ? undefined : key === 'Enter' ? '\r' : key;
  await comanda('Input.dispatchKeyEvent', { type: 'keyDown', ...comune, text });
  if (!altro.autoRepeat) await comanda('Input.dispatchKeyEvent', { type: 'keyUp', ...comune });
}
const vuota = async () => {
  await apri('/nuovo/');
  await valuta(`localStorage.clear()`);
  await apri('/nuovo/');
};

async function fuoco() {
  await vuota();
  const stato = () => valuta(`const a = document.activeElement; return { testo: a.textContent.slice(0, 20), spento: a.getAttribute('aria-disabled'), cursore: getComputedStyle(a).cursor, bordo: getComputedStyle(a).borderTopStyle, tempo: document.querySelector('.cursore input').value }`);
  await valuta(`bottone('Boom bap').click(); await aspetta(50); bottone('Annulla').focus()`);
  await tasto('Enter');
  const m = await stato();
  await tasto('Enter');
  const poi = await stato();
  controlla('1. Annulla da tastiera con una voce sola', m.testo === 'Annulla' && m.spento === 'true' && m.tempo === '120' && m.cursore === 'not-allowed' && m.bordo === 'dashed' && poi.testo === 'Annulla' && poi.tempo === '120', `focus su ${m.testo}, aria-disabled ${m.spento}, cursore ${m.cursore}`);
}

/* Funzioni di pagina comuni ai colpi dal vivo. Il piatto usa una sola sorgente: si contano gli avvii. */
const DAL_VIVO = `
  window.colpi = 0;
  const avvia = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) { colpi++; return avvia.apply(this, a); };
  window.riga = (nome) => [...document.querySelectorAll('[aria-label^="' + nome + ', passo"]')].map((b) => b.dataset.intensita).join('');
  window.testina = (k) => finoA('la testina su ' + k, () => document.querySelector('[data-testina="' + k + '"]'));
  window.midi = () => [...document.querySelectorAll('[role=status]')].map((p) => p.textContent).find((t) => /MIDI|permesso/.test(t));`;

async function tastiera() {
  await vuota();
  await valuta(`${DAL_VIVO} bottone('Svuota tutto').click()`);
  const conta = async (azione) => {
    const prima = await valuta(`return colpi`);
    await azione();
    await attendi(100);
    return (await valuta(`return colpi`)) - prima;
  };
  const uno = await conta(() => tasto('d'));
  const tenuto = await conta(async () => { for (let i = 0; i < 20; i++) await tasto('d', { autoRepeat: true }); });
  const conCtrl = await conta(() => tasto('d', { modifiers: 2 }));
  await valuta(`const i = document.body.appendChild(document.createElement('input')); i.id = 'campo'; i.focus()`);
  const nelCampo = await conta(() => tasto('d'));
  const scritto = await valuta(`const v = campo.value; campo.remove(); return v`);
  controlla('5. tasti', uno === 1 && tenuto === 0 && conCtrl === 0 && nelCampo === 0 && scritto === 'd', `${uno} colpo con D, ${tenuto} con venti ripetizioni, ${conCtrl} con Ctrl, ${nelCampo} in un campo che riceve "${scritto}"`);

  /*
   * La testina segue currentTime meno la latenza, i colpi seguono getOutputTimestamp: sono due strade diverse
   * verso ciò che si sente. A 120 bpm il confine sta 62,5 ms dopo che la testina si è accesa.
   */
  const m = await valuta(`
    bottone('Registra').click(); bottone('Avvia').click();
    const scarti = [], attesi = Array(16).fill(0);
    for (const [k, ritardo] of [[1, 0], [4, 30], [7, 90], [10, 30], [13, 90], [15, 90], [3, 0]]) {
      await testina(k);
      const da = performance.now(); while (performance.now() - da < ritardo);
      const e = new KeyboardEvent('keydown', { key: 'd', bubbles: true });
      const o = ctx.getOutputTimestamp();
      scarti.push((o.contextTime + (e.timeStamp - o.performanceTime) / 1000 - (ctx.currentTime - ctx.outputLatency)) * 1000);
      document.body.dispatchEvent(e);
      attesi[(k + (ritardo > 62 ? 1 : 0)) % 16] = 1;
    }
    await aspetta(50); bottone('Ferma').click();
    return { attesi: attesi.join(''), scritti: riga('Hi-hat'), scarto: Math.max(...scarti.map(Math.abs)), latenza: ctx.outputLatency * 1000 }`);
  controlla('5. colpi registrati nel passo più vicino', m.attesi === m.scritti, `attesi ${m.attesi}, scritti ${m.scritti}, i due orologi distano al più ${m.scarto.toFixed(1)} ms, latenza ${m.latenza.toFixed(0)} ms`);
}

/* Permesso negato e concesso sono quelli veri del browser. Il dispositivo invece è finto: qui non ce n'è uno. */
async function midi() {
  // Senza sysex Chromium risponde «granted» ma requestMIDIAccess viene comunque rifiutato.
  const permesso = (setting) => comanda('Browser.setPermission', { origin: `http://127.0.0.1:${PORTA}`, permission: { name: 'midi', sysex: true }, setting });
  await permesso('denied');
  await vuota();
  await valuta(DAL_VIVO);
  const negato = await valuta(`bottone('Collega MIDI').click(); await finoA('una risposta', () => !/attesa|premi Collega/.test(midi())); return midi()`);
  const dopo = await valuta(`const p = colpi; document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'd', bubbles: true })); await aspetta(100); return colpi - p`);
  controlla('5. MIDI, permesso negato dal browser', /negato/.test(negato) && dopo === 1, negato);
  await permesso('granted');
  await vuota();
  await valuta(DAL_VIVO);
  const concesso = await valuta(`bottone('Collega MIDI').click(); await finoA('una risposta', () => !/attesa|premi Collega/.test(midi())); return midi()`);
  controlla('5. MIDI, permesso concesso dal browser', /MIDI attivo|MIDI collegato/.test(concesso), concesso);

  await vuota();
  const m = await valuta(`${DAL_VIVO}
    const accesso = { inputs: new Map(), onstatechange: null };
    const porta = (name) => ({ name, state: 'connected', onmidimessage: null, close: async () => {} });
    const pad = porta('Pad finto'), altro = porta('Altro finto');
    accesso.inputs.set('1', pad);
    navigator.requestMIDIAccess = async () => accesso;
    bottone('Svuota tutto').click(); bottone('Collega MIDI').click();
    await finoA('il dispositivo', () => midi().includes('Pad finto'));
    accesso.inputs.set('2', altro); accesso.onstatechange(); await aspetta(50);
    const due = midi().includes('Pad finto, Altro finto');
    bottone('Registra').click(); bottone('Avvia').click();
    for (const [k, velocita] of [[2, 120], [5, 60], [9, 0]]) {
      await testina(k);
      altro.onmidimessage({ data: new Uint8Array([0x99, 42, velocita]), timeStamp: performance.now() });
    }
    await aspetta(50); bottone('Ferma').click();
    altro.state = 'disconnected'; accesso.onstatechange(); await aspetta(50);
    const uno = midi().includes('MIDI collegato: Pad finto.');
    bottone('Scollega MIDI').click(); await aspetta(50);
    return { due, uno, scritti: riga('Hi-hat'), libero: pad.onmidimessage === null && accesso.onstatechange === null }`);
  controlla('5. MIDI, dispositivo finto', m.due && m.uno && m.libero && m.scritti === '0020010000000000', `scritti ${m.scritti}, collegato a caldo ${m.due}, scollegato ${m.uno}, porte liberate ${m.libero}`);
}

/*
 * Che cosa suona in ogni passo: K se parte una cassa, S se parte un rullante, - se non parte nulla. Il rullante
 * si riconosce dalle differenze fra campioni vicini, che nella cassa sono piccole; in entrambi i casi il passo
 * comincia con più energia di quanta ne restava dal precedente.
 */
const LETTERE = `
  window.lettere = (c, f, inizio, quanti) => {
    const energia = (da, a, d) => { let s = 0; const i = Math.round(da * f), n = Math.round(a * f); for (let k = Math.max(i, d); k < n; k++) s += (d ? c[k] - c[k - 1] : c[k]) ** 2; return Math.sqrt(s / (n - i)); };
    let testo = '';
    for (let n = 0; n < quanti; n++) {
      const t = inizio + n * 0.125, parte = (d) => energia(t + 0.005, t + 0.04, d) > 3 * energia(t - 0.02, t - 0.005, d);
      testo += energia(t + 0.005, t + 0.04, 1) > 0.03 ? (parte(1) ? 'S' : '-') : parte(0) ? 'K' : '-';
    }
    return testo;
  };`;
const riassumi = (testo) => testo.replace(/(.)\1*/g, (serie, c) => `${serie.length}${c} `).trim();

async function formati() {
  await apri('/nuovo/');
  await semina(brano(QUATTRO));
  await apri('/nuovo/');
  const m = await valuta(`${DAL_VIVO} const catena = () => [...document.querySelectorAll('.catena button')].map((b) => b.textContent).join('');
    const prima = [riga('Kick'), catena()];
    bottone('Accoda A').click(); await aspetta(50);
    const v1 = JSON.parse(localStorage.getItem('drum-machine/brano/v1')), v2 = JSON.parse(localStorage.getItem('drum-machine/brano/v2'));
    return { prima: prima.join(' '), v1: 'tracce' in v1, v2: v2.sequenza.join('') }`);
  controlla('2. brano salvato nel formato precedente', m.prima === '2000200020002000 A' && m.v1 && m.v2 === 'AA', `aperto come ${m.prima}, poi salvato con sequenza ${m.v2}, copia vecchia intatta ${m.v1}`);

  // Scritto dalla versione con un pattern solo: Boom bap.
  await vuota();
  await apri('/nuovo/#ritmo=AVghWkYtPEYjAAJAEAAAAgACERERUQAAAAAAAAAAAAAAAA');
  const vecchio = await valuta(`${DAL_VIVO} return document.querySelector('.cursore input').value + ' ' + riga('Kick') + ' ' + document.querySelectorAll('[role=alert]').length`);
  controlla('2. indirizzo della versione 1', vecchio === '88 2000000100100000 0', vecchio);

  await semina(dueBrani(QUATTRO), 2);
  await apri('/nuovo/');
  const hash = await valuta(`bottone('Copia indirizzo').click(); await aspetta(100); return location.hash`);
  await vuota();
  await apri('/nuovo/' + hash);
  const nuovo = await valuta(`${DAL_VIVO} const a = riga('Kick'); bottone('Modifica il pattern B').click(); await aspetta(50);
    return [a, riga('Snare'), [...document.querySelectorAll('.catena button')].map((b) => b.textContent).join('')].join(' ')`);
  controlla('2. indirizzo della versione 2', nuovo === '2000200020002000 2000200020002000 AB', `${hash.length - 7} caratteri, riaperto come ${nuovo}`);
}

async function catena() {
  await semina(dueBrani(TUTTI), 2);
  for (const vieta of [false, true]) {
    await apri('/nuovo/');
    const m = await valuta(`${LETTERE}
      vietaProcessore = ${vieta};
      const visto = new Set();
      const guarda = setInterval(() => {
        const qui = [...document.querySelectorAll('.catena button')].findIndex((b) => b.getAttribute('aria-current'));
        if (qui >= 0) visto.add('AB'[qui] + (document.querySelector('.testina') ? ' con testina' : ' senza'));
      }, 10);
      bottone('Avvia').click();
      await finoA('il contesto audio', () => window.registra);
      await finoA('sei secondi di suono', () => { const i = blocchi.findIndex((b) => b.c.some((v) => Math.abs(v) > 0.02)); return i >= 0 && blocchi.at(-1).t - blocchi[i].t > 6.2; });
      bottone('Ferma').click(); clearInterval(guarda);
      const f = ctx.sampleRate, primo = blocchi[0].t;
      const c = componi(f);
      const inizio = c.findIndex((v) => Math.abs(v) > 0.02) / f;
      return { testo: lettere(c, f, inizio, 48), visto: [...visto].sort().join(', ') }`);
    const nome = vieta ? 'col timer' : 'col worklet';
    controlla(`2. A B dal vivo, ${nome}`, m.testo === 'K'.repeat(16) + 'S'.repeat(16) + 'K'.repeat(16), riassumi(m.testo));
    // Al cambio di battuta l'elenco e la testina si aggiornano nello stesso render.
    controlla(`2. testina, ${nome}`, m.visto === 'A con testina, B senza', `mostrando A: ${m.visto}`);
  }
}

async function catenaEsportata() {
  await apri('/nuovo/');
  await semina(dueBrani(TUTTI), 2);
  await apri('/nuovo/');
  const m = await valuta(`${LETTERE}
    const file = []; HTMLAnchorElement.prototype.click = function () { file.push(fetch(this.href).then((r) => r.arrayBuffer())); };
    const esiti = [];
    for (const nome of ['Esporta WAV da ripetere', 'Esporta WAV con la coda']) {
      bottone(nome).click();
      await finoA('il file WAV', () => file.length);
      const b = await file.pop(), c = Float32Array.from(new Int16Array(b, 44), (v) => v / 32767);
      // Nel ciclo il passo 0 non ha un prima: si mette davanti la fine del file, che è ciò che si sente ripetendolo.
      const intero = new Float32Array(c.length + 4800); intero.set(c.subarray(-4800)); intero.set(c, 4800);
      esiti.push({ byte: b.byteLength, durata: c.length / 48000, testo: lettere(intero, 48000, 0.1, 32) });
      await finoA('il bottone', () => bottone(nome).getAttribute('aria-disabled') !== 'true');
    }
    return esiti`);
  m.forEach(({ byte, durata, testo }, i) =>
    controlla(`2. WAV di A B, ${i ? 'coda' : 'ciclo'}`, durata === (i ? 4.4 : 4) && testo === 'K'.repeat(16) + 'S'.repeat(16), `${durata} s, ${byte} byte, ${riassumi(testo)}`));
}

async function esportazione() {
  await apri('/nuovo/');
  await semina(brano(QUATTRO));
  await apri('/nuovo/');
  // Si preme il bottone vero e si intercetta il file nel punto in cui diventa uno scaricamento.
  await valuta(`window.file = []; HTMLAnchorElement.prototype.click = function () { file.push({ nome: this.download, dati: fetch(this.href).then((r) => r.arrayBuffer()) }); }`);
  for (const [nome, forma, durata] of [['Esporta WAV da ripetere', 'ciclo', 2], ['Esporta WAV con la coda', 'coda', 2.4]]) {
    const m = await valuta(`
      const da = performance.now(); bottone('${nome}').click();
      await finoA('il file WAV', () => file.length);
      const ms = performance.now() - da, { nome, dati } = file.pop(), b = await dati;
      const v = new Int16Array(b, 44), c = Array.from(v, (x) => x / 32767);
      const reso = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(b.slice(0));
      const picco = Math.max(...c.map(Math.abs));
      let testo = ''; new Uint8Array(b).forEach((x) => testo += String.fromCharCode(x));
      // Lo stacco fra ultimo e primo campione, contro il più grande fra due campioni vicini.
      let salto = 0; for (let i = 1; i < c.length; i++) salto = Math.max(salto, Math.abs(c[i] - c[i - 1]));
      return { nome, ms: Math.round(ms), byte: b.byteLength, picco, durata: reso.duration, colpi: attacchi(c, 48000, picco * 0.01, 0.05), giunto: Math.abs(c[0] - c.at(-1)), salto, base64: btoa(testo) }`);
    await writeFile(join(tmpdir(), m.nome), Buffer.from(m.base64, 'base64'));
    const scarti = m.colpi.map((t, i) => (t - i * 0.5) * 1000);
    controlla(`4. ${forma}, durata`, Math.abs(m.durata - durata) < 1e-6 && m.byte === 44 + durata * 96_000, `${m.durata} s, ${m.byte} byte, pronto in ${m.ms} ms, picco ${m.picco.toFixed(2)}, ${join(tmpdir(), m.nome)}`);
    controlla(`4. ${forma}, attacchi entro 1 ms`, scarti.length === 4 && scarti.every((s) => Math.abs(s) <= 1), scarti.map((s) => s.toFixed(3)).join(' ') + ' ms');
    if (forma === 'ciclo') controlla('4. ciclo, giunto', m.giunto <= m.salto, `stacco fine-inizio ${m.giunto.toFixed(5)}, massimo interno ${m.salto.toFixed(5)}`);
  }
}

/* Cassa su tutti i passi: il segnale ricomincia ogni 125 ms e un colpo mancante lascia un vuoto. */
async function blocco(percorso, vieta) {
  await apri(percorso);
  await semina(brano(TUTTI));
  await apri(percorso);
  richieste.length = 0;
  return valuta(`
    vietaProcessore = ${vieta};
    bottone('Avvia').click();
    await finoA('il contesto audio', () => window.registra);
    await aspetta(1500);
    const da = ctx.currentTime, fine = performance.now() + 500;
    while (performance.now() < fine);
    const a = ctx.currentTime;
    await aspetta(1500);
    bottone('Ferma').click();
    const f = ctx.sampleRate, primo = blocchi[0].t, c = componi(f);
    // Energia per finestre di 5 ms: un colpo è un salto netto rispetto alla finestra di 10 ms prima.
    const n = Math.round(f * 0.005), e = [];
    for (let i = 0; i + n <= c.length; i += n) e.push(Math.sqrt(c.subarray(i, i + n).reduce((s, v) => s + v * v, 0) / n));
    const max = Math.max(...e), colpi = [];
    for (let i = 2; i < e.length; i++) if (e[i] > max * 0.35 && e[i] > 1.5 * e[i - 2] && (!colpi.length || i * 0.005 - colpi.at(-1) > 0.06)) colpi.push(i * 0.005);
    const distanze = colpi.slice(1).map((t, i) => t - colpi[i]);
    return { bloccato: a - da, frequenza: f, colpi: colpi.length, persi: distanze.reduce((s, d) => s + Math.round(d / 0.125) - 1, 0), massima: Math.max(...distanze), buchi: blocchi.length * 128 - Math.round((blocchi.at(-1).t - primo) * f) - 128 }`);
}

/* Le due casse, a nodi e calcolata, rese fuori tempo reale e sottratte campione per campione. */
async function confrontoCasse() {
  await apri('/nuovo/');
  const processore = (await readdir(join(DIST, 'assets'))).find((f) => f.startsWith('processore'));
  const m = await valuta(`
    const F = 48000, uno = ${dueBrani(QUATTRO, 1)};
    const calcolata = new OfflineAudioContext(1, F / 2, F), nodi = new OfflineAudioContext(1, F / 2, F);
    await calcolata.audioWorklet.addModule('assets/${processore}');
    new AudioWorkletNode(calcolata, 'cassa', { numberOfInputs: 0, outputChannelCount: [1],
      processorOptions: { brano: uno, cursore: { posizione: 0, passo: 0, tempo: 0 }, anticipo: 0.12 } }).connect(calcolata.destination);
    const o = nodi.createOscillator(), g = nodi.createGain();
    o.frequency.setValueAtTime(150, 0); o.frequency.exponentialRampToValueAtTime(48, 0.12);
    g.gain.setValueAtTime(0.0001, 0); g.gain.linearRampToValueAtTime(1, 0.003); g.gain.exponentialRampToValueAtTime(0.0001, 0.38);
    o.connect(g).connect(nodi.destination); o.start(0); o.stop(0.4);
    const [a, b] = (await Promise.all([calcolata.startRendering(), nodi.startRendering()])).map((r) => r.getChannelData(0));
    return { scarto: Math.max(...a.map((v, i) => Math.abs(v - b[i]))), picco: Math.max(...a) }`);
  controlla('6. cassa calcolata contro cassa a nodi', m.scarto < 0.01 && m.picco > 0.8, `scarto massimo ${m.scarto.toFixed(5)} su un picco di ${m.picco.toFixed(2)}`);
}

async function worklet() {
  const descrivi = (m) => `bloccata ${Math.round(m.bloccato * 1000)} ms, ${m.colpi} colpi, ${m.persi} persi, distanza massima ${Math.round(m.massima * 1000)} ms`;
  const nuovo = await blocco('/nuovo/', false);
  controlla('6. processore caricato dalla build', richieste.some((r) => /^200 .*processore/.test(r)), richieste.join(', ') || 'nessuna richiesta');
  controlla('6. col worklet nessun colpo perso', nuovo.persi === 0 && nuovo.colpi > 20, descrivi(nuovo));
  const ritorno = await blocco('/nuovo/', true);
  controlla('6. worklet vietato, motore precedente', ritorno.colpi > 15 && ritorno.persi > 0, descrivi(ritorno));
  if (distTappa9) {
    const prima = await blocco('/tappa9/', false);
    controlla('6. tappa 9, a confronto', prima.persi > 0, descrivi(prima));
  }
}

try {
  ws = await collega();
  await new Promise((r) => { ws.onopen = r; });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) mappaAttese.get(m.id)(m);
    else if (m.method === 'Runtime.exceptionThrown') console.log('ECCEZIONE', m.params.exceptionDetails.exception?.description);
  };
  await comanda('Page.enable');
  await comanda('Runtime.enable');
  await comanda('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { ${REGISTRATORE} })()` });
  const gruppi = { 1: [gesto, fuoco], 2: [formati, catena, catenaEsportata], 4: [esportazione], 5: [tastiera, midi], 6: [confrontoCasse, worklet] };
  const solo = process.env.SOLO?.split(',') ?? Object.keys(gruppi);
  for (const numero of solo) for (const misura of gruppi[numero]) await misura();
  process.exitCode = esiti.every(Boolean) ? 0 : 1;
} finally {
  ws?.close();
  browser.off('exit', interrotto);
  browser.kill();
  server.close();
  await attendi(500);
  await rm(profilo, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
