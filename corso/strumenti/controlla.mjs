// Verifica i moduli rispetto a CONTRATTO.md e al codice del progetto.
// Uso: node strumenti/controlla.mjs [cartella-sorgente]
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import {
  CORSO, DEMO_NOTE, PROGETTO, SALTO, creaAncore, normalizza, elencaMd, leggiFrontMatter, leggiIndice, testoSemplice, titoloBlocco,
} from './comune.mjs';

const sorgente = realpathSync.native(process.argv[2] ?? join(CORSO, 'moduli'));
const indice = leggiIndice();
const file = elencaMd(sorgente);
const errori = [];
const avvisi = [];

const CHIAVI = ['titolo', 'parte', 'tappa', 'durata', 'prerequisiti', 'covers-paths'];
const INIZIO = ['Che cosa saprai fare', 'Il problema'];
const CORREZIONI = 'Che cosa correggere nella tappa originale';
const FINE = ['Esperimento guidato', 'Errori frequenti', 'Laboratorio', 'Domande di verifica', 'Limite e passo successivo', 'Fonti'];
const LINGUE_CODICE = new Set(['js', 'jsx', 'mjs', 'cjs', 'ts', 'tsx', 'javascript', 'typescript', 'css', 'html']);
const EMOJI = /(?![©®™\u2194-\u21AA])(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\uFE0F)/u;

/** Windows trova un file anche con le maiuscole sbagliate, GitHub e Linux no: si chiede il nome vero. */
const esiste = (p) => existsSync(p) && realpathSync.native(p) === resolve(p);
const eFile = (p) => esiste(p) && statSync(p).isFile();
const nelProgetto = (p) => [join(PROGETTO, p), join(CORSO, p)].find(eFile);

/** Divide il corpo in righe di prosa e blocchi di codice, con i numeri di riga del file. */
function scandisci(corpo, scarto) {
  const prosa = [];
  const blocchi = [];
  let aperto = null;
  corpo.split('\n').forEach((testo, i) => {
    const n = i + 1 + scarto;
    if (aperto) {
      const fine = testo.match(/^[ \t>]*(`{3,}|~{3,})[ \t]*$/);
      if (fine && fine[1][0] === aperto.segno[0] && fine[1].length >= aperto.segno.length) aperto = null;
      else aperto.righe.push({ n, testo });
      return;
    }
    const inizio = testo.match(/^[ \t>]*(?:(?:[-*+]|\d+[.)])[ \t]+)?(`{3,}|~{3,})([^`]*)$/);
    if (inizio) {
      aperto = { n, segno: inizio[1], info: inizio[2].trim(), righe: [] };
      blocchi.push(aperto);
    } else {
      // Il codice in linea diventa spazio: può citare simboli e percorsi veri.
      prosa.push({ n, grezza: testo, testo: testo.replace(/(?<!`)(`+)(?!`)(.*?[^`])\1(?!`)/g, (m) => ' '.repeat(m.length)) });
    }
  });
  return { prosa, blocchi, aperto };
}


/** Null se il blocco è contenuto nel testo, altrimenti la prima riga che non torna. */
function primaDifferenza(blocco, originale) {
  const testo = `\n${originale.split(/\r?\n/).map(normalizza).filter(Boolean).join('\n')}\n`;
  const segmenti = [[]];
  for (const r of blocco.righe) {
    const t = normalizza(r.testo);
    if (SALTO.test(t)) segmenti.push([]);
    else if (t) segmenti.at(-1).push({ n: r.n, t });
  }
  if (segmenti.every((s) => !s.length)) return { n: blocco.n, motivo: 'blocco vuoto' };
  let da = 0;
  for (const s of segmenti.filter((x) => x.length)) {
    // Righe intere: senza gli a capo ai lati un estratto troncato a metà riga risulterebbe fedele.
    const intere = (righe) => `\n${righe.map((r) => r.t).join('\n')}\n`;
    const cerca = intere(s);
    const dove = testo.indexOf(cerca, da);
    if (dove >= 0) { da = dove + cerca.length - 1; continue; }
    if (testo.includes(cerca)) return { n: s[0].n, motivo: 'estratto presente nel file ma in ordine diverso' };
    let quante = 1;
    while (quante < s.length && testo.includes(intere(s.slice(0, quante)), da)) quante += 1;
    return { n: s[quante - 1].n, motivo: `riga non trovata in questo punto del file: ${s[quante - 1].t}` };
  }
  return null;
}

function titoliDi(prosa) {
  const ancora = creaAncore();
  return prosa.flatMap(({ n, grezza }) => {
    const m = grezza.match(/^(#{1,6})\s+(.*?)\s*#*$/);
    if (!m) return [];
    const testo = testoSemplice(m[2]);
    return [{ n, livello: m[1].length, testo, id: ancora(testo) }];
  });
}

const documenti = new Map();
for (const nome of file) {
  const grezzo = readFileSync(join(sorgente, nome), 'utf8');
  try {
    const fm = leggiFrontMatter(grezzo);
    const doc = { ...fm, ...scandisci(fm.corpo, fm.scarto) };
    doc.titoli = titoliDi(doc.prosa);
    doc.frontMatter = grezzo.replace(/^\uFEFF/, '').split(/\r?\n/).slice(0, fm.scarto);
    documenti.set(nome, doc);
  } catch (e) {
    errori.push({ nome, n: 1, testo: e.message });
  }
}

function controllaDati(nome, doc, err) {
  const { dati, righe } = doc;
  if (!dati) { err(1, 'manca il front matter'); return; }
  for (const c of CHIAVI) if (!(c in dati)) err(1, `front matter senza "${c}"`);
  for (const c of ['titolo', 'parte', 'tappa']) {
    if (c in dati && (Array.isArray(dati[c]) ? !dati[c].length : dati[c] === '')) err(righe[c], `"${c}" è vuoto`);
  }
  if ('durata' in dati && !(typeof dati.durata === 'number' && dati.durata > 0)) err(righe.durata, '"durata" deve essere un numero di minuti');
  const voce = indice.find((m) => m.file === nome);
  if (!voce) err(1, "file assente dall'indice di CONTRATTO.md");
  for (const c of ['prerequisiti', 'covers-paths']) {
    if (c in dati && !Array.isArray(dati[c])) err(righe[c], `"${c}" deve essere una lista`);
  }
  for (const p of [dati.prerequisiti ?? []].flat()) {
    if (!indice.some((m) => m.n === Number(p))) err(righe.prerequisiti, `prerequisito inesistente: ${p}`);
    else if (voce && Number(p) >= voce.n) err(righe.prerequisiti, `il prerequisito ${p} non precede il modulo`);
  }
  for (const p of [dati['covers-paths'] ?? []].flat()) {
    if (!nelProgetto(String(p))) err(righe['covers-paths'], `covers-paths: file inesistente ${p}`);
  }
}

function controllaSezioni(nome, doc, err) {
  const { titoli, prosa } = doc;
  const h1 = titoli.filter((t) => t.livello === 1);
  const numero = indice.find((m) => m.file === nome)?.n;
  if (h1.length !== 1) err(h1[1]?.n ?? doc.scarto + 1, `serve un solo titolo di primo livello, trovati ${h1.length}`);
  else if (Number(h1[0].testo.match(/^(\d+)\.\s/)?.[1]) !== numero) err(h1[0].n, `il titolo deve cominciare con "${numero}. "`);
  const h2 = titoli.filter((t) => t.livello === 2);
  if (h1[0]) {
    const fino = h2[0]?.n ?? Infinity;
    if (!prosa.some((r) => r.n > h1[0].n && r.n < fino && r.testo.trim())) err(h1[0].n, 'manca il paragrafo introduttivo dopo il titolo');
  }
  const nomi = h2.map((t) => t.testo);
  let ultimo = -1;
  for (const t of [...INIZIO, ...FINE]) {
    const dove = nomi.indexOf(t);
    if (dove < 0) { err(doc.scarto + 1, `manca la sezione "${t}"`); continue; }
    if (dove < ultimo) err(h2[dove].n, `sezione "${t}" fuori ordine`);
    ultimo = Math.max(ultimo, dove);
  }
  const [problema, correzioni, esperimento] = ['Il problema', CORREZIONI, 'Esperimento guidato'].map((t) => nomi.indexOf(t));
  if (problema >= 0 && esperimento > problema) {
    const proprie = nomi.slice(problema + 1, esperimento).filter((t) => t !== CORREZIONI).length;
    if (proprie < 2) err(h2[problema].n, `servono almeno due sezioni di spiegazione, trovate ${proprie}`);
    if (correzioni >= 0 && correzioni !== esperimento - 1) err(h2[correzioni].n, `"${CORREZIONI}" va subito prima dell'esperimento`);
    for (let i = 0; i < h2.length; i += 1) {
      if ((i < problema && !INIZIO.includes(nomi[i])) || (i > esperimento && !FINE.includes(nomi[i]) && nomi[i] !== CORREZIONI)) {
        err(h2[i].n, `sezione non prevista in questo punto: "${nomi[i]}"`);
      }
    }
  }
  const domande = nomi.indexOf('Domande di verifica');
  if (domande >= 0) {
    const [da, a] = [h2[domande].n, h2[domande + 1]?.n ?? Infinity];
    const quante = prosa.filter((r) => r.n > da && r.n < a && /<details\b/.test(r.testo)).length;
    if (quante < 4 || quante > 6) err(da, `le domande con risposta devono essere da 4 a 6, trovate ${quante}`);
  }
}

function controllaIndirizzo(url, n, immagine, doc, err, base = sorgente) {
  if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(url)) {
    if (immagine) err(n, `immagine dalla rete: ${url}`);
    return;
  }
  const [, percorso, , ancora] = url.match(/^([^?#]*)(\?[^#]*)?(?:#(.*))?$/);
  if (!percorso) {
    if (ancora && !doc.titoli.some((t) => t.id === ancora)) err(n, `ancora inesistente: #${ancora}`);
    return;
  }
  let assoluto;
  try { assoluto = resolve(base, decodeURI(percorso)); } catch { err(n, `indirizzo non valido: ${url}`); return; }
  if (!esiste(assoluto)) { err(n, `${immagine ? 'immagine' : 'collegamento a file'} inesistente: ${url}`); return; }
  const altro = documenti.get(relative(sorgente, assoluto)) ?? guide.get(assoluto);
  if (ancora && altro && !altro.titoli.some((t) => t.id === ancora)) err(n, `ancora inesistente: ${url}`);
}

function controllaIndirizzi(doc, err, base) {
  for (const { n, testo } of doc.prosa) {
    const vedi = (url, immagine = false) => controllaIndirizzo(url, n, immagine, doc, err, base);
    for (const m of testo.matchAll(/(!?)\[(?:[^\]\\]|\\.)*\]\(\s*(?:<([^>]*)>|([^\s)]+))/g)) vedi(m[2] ?? m[3], m[1] === '!');
    // Immagine dentro un collegamento: [![alt](img)](url)
    for (const m of testo.matchAll(/\)\]\(\s*(?:<([^>]*)>|([^\s)]+))/g)) vedi(m[1] ?? m[2]);
    const riferimento = testo.match(/^\s{0,3}\[(?!\^)[^\]]+\]:\s*<?([^\s>]+)/);
    if (riferimento) vedi(riferimento[1]);
    for (const m of testo.matchAll(/<(a|img|source)\b[^>]*?\s(?:href|src)=["']([^"']+)["']/gi)) vedi(m[2], m[1].toLowerCase() !== 'a');
  }
}

/* Le guide fuori da moduli/ non seguono la forma dei moduli, ma i loro collegamenti si rompono allo stesso modo. */
const guide = new Map([join(PROGETTO, 'README.md'), join(CORSO, 'README.md'), join(CORSO, 'EVOLUZIONE.md')].map((guida) => {
  const doc = scandisci(readFileSync(guida, 'utf8'), 0);
  doc.titoli = titoliDi(doc.prosa);
  return [guida, doc];
}));
for (const [guida, doc] of guide) {
  controllaIndirizzi(doc, (n, testo) => { errori.push({ nome: relative(PROGETTO, guida), n, testo }); }, resolve(guida, '..'));
}

for (const [nome, doc] of documenti) {
  const err = (n, testo) => { errori.push({ nome, n, testo }); };
  controllaDati(nome, doc, err);
  controllaSezioni(nome, doc, err);
  if (doc.aperto) err(doc.aperto.n, 'blocco di codice non chiuso');

  // Trattini ed emoji si cercano anche nel codice in linea: il contratto esclude solo i blocchi.
  for (const r of [...doc.frontMatter.map((grezza, i) => ({ n: i + 1, grezza })), ...doc.prosa]) {
    if (/[\u2012-\u2015]/.test(r.grezza)) err(r.n, 'trattino lungo');
    const emoji = r.grezza.match(EMOJI);
    if (emoji) err(r.n, `emoji: ${emoji[0]}`);
  }
  controllaIndirizzi(doc, err);
  for (const { n, testo } of doc.prosa) {
    for (const m of testo.matchAll(/data-demo\s*=\s*["']?([^"'\s>]*)/g)) {
      if (!DEMO_NOTE.includes(m[1])) err(n, `demo sconosciuta: "${m[1]}"`);
      else if (testo.trim() !== `<div data-demo="${m[1]}"></div>`) err(n, `la demo va su una riga propria: <div data-demo="${m[1]}"></div>`);
    }
  }
  for (const b of doc.blocchi) {
    const titolo = titoloBlocco(b.info);
    const lingua = b.info.split(/\s+/)[0].toLowerCase();
    if (!titolo) {
      if (LINGUE_CODICE.has(lingua)) avvisi.push({ nome, n: b.n, testo: `blocco ${lingua} senza title: non è stato confrontato con il codice` });
      continue;
    }
    if (/^esempio\b/i.test(titolo)) continue;
    const trovato = nelProgetto(titolo);
    if (trovato) {
      const d = primaDifferenza(b, readFileSync(trovato, 'utf8'));
      if (d) err(d.n, `${titolo}: ${d.motivo}`);
    } else if (titolo.includes('/') || extname(titolo)) {
      err(b.n, `il titolo del blocco indica un file inesistente: ${titolo}`);
    }
  }
}

const mostra = (lista) => lista
  .sort((a, b) => (a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : a.n - b.n))
  .forEach((e) => console.log(`  ${e.nome}:${e.n}  ${e.testo}`));
if (avvisi.length) { console.log(`Avvisi (${avvisi.length}), non bloccanti:`); mostra(avvisi); }
if (errori.length) { console.log(`Errori (${errori.length}):`); mostra(errori); }
const mancanti = indice.filter((m) => !file.includes(m.file)).map((m) => m.n);
if (mancanti.length) console.log(`Moduli non ancora scritti: ${mancanti.join(', ')}`);
if (!file.length) console.log(`Nessun modulo in ${sorgente}: niente è stato verificato.`);
else console.log(`${file.length} moduli controllati, ${errori.length} errori, ${avvisi.length} avvisi.`);
process.exitCode = errori.length || !file.length ? 1 : 0;
