// Rende moduli/*.md in sito/*.html, leggibile da file:// senza rete.
// Uso: node strumenti/costruisci.mjs [cartella-sorgente] [cartella-di-uscita]
import { homedir } from 'node:os';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, isAbsolute, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import hljs from 'highlight.js';
import { Marked } from 'marked';
import footnote from 'marked-footnote';
import {
  CORSO, DEMO_NOTE, PROGETTO, creaAncore, elencaMd, leggiFrontMatter, leggiIndice, suGitHub, testoSemplice, titoloBlocco,
  titoloDaFile, trovaRighe,
} from './comune.mjs';
import { MACCHINE } from './macchine.mjs';

const sorgente = resolve(process.argv[2] ?? join(CORSO, 'moduli'));
const uscita = resolve(process.argv[3] ?? join(CORSO, 'sito'));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const due = (n) => String(n).padStart(2, '0');
const durataTesto = (min) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(' ');
};

/** Riscrive un indirizzo relativo a moduli/ perché valga dalla cartella di uscita. */
function ribasa(href) {
  if (/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(href)) return href;
  const [, percorso, coda] = href.match(/^([^?#]*)(.*)$/);
  const modulo = percorso.match(/^(?:\.\/)?([^/]+)\.md$/);
  if (modulo) return `${modulo[1]}.html${coda}`;
  let assoluto;
  try { assoluto = resolve(sorgente, decodeURI(percorso)); } catch { return href; }
  const rel = relative(uscita, assoluto);
  const nuovo = isAbsolute(rel)
    ? pathToFileURL(assoluto).href
    : rel.split(/[\\/]/).map((p) => encodeURIComponent(p)).join('/');
  return nuovo + coda;
}

const ribasaHtml = (html) => html.replace(
  /(<(?:a|img|source)\b[^>]*?\s(?:href|src)=)(["'])(.*?)\2/gi,
  (_, prima, q, url) => `${prima}${q}${ribasa(url)}${q}`,
);

/** Collegamento alle righe da cui viene un estratto; vuoto se il titolo non indica un file del progetto. */
function remoto(titolo, testo) {
  const percorso = [titolo, `corso/${titolo}`].find((p) => titolo && existsSync(join(PROGETTO, p)));
  if (!percorso) return '';
  const url = suGitHub(percorso, trovaRighe(testo, readFileSync(join(PROGETTO, percorso), 'utf8')));
  return url && `<a class="remoto" href="${esc(url)}" target="_blank" rel="noopener" aria-label="Su GitHub: ${esc(titolo)}">Su GitHub</a>`;
}

function bloccoCodice(testo, info) {
  const lingua = (info ?? '').trim().split(/\s+/)[0].toLowerCase();
  const nota = lingua && !lingua.startsWith('title=') && hljs.getLanguage(lingua);
  const codice = nota ? hljs.highlight(testo, { language: lingua, ignoreIllegals: true }).value : esc(testo);
  const titolo = titoloBlocco(info);
  const etichetta = titolo || (nota ? lingua : 'testo');
  return `<figure class="codice"><figcaption><span${titolo ? ' class="percorso"' : ''}>${esc(etichetta)}</span>${remoto(titolo, testo)}`
    + '<button type="button" class="copia" hidden>Copia</button></figcaption>'
    + `<pre tabindex="0" role="group" aria-label="Codice: ${esc(etichetta)}"><code>${codice}\n</code></pre></figure>\n`;
}

function rendi(corpo) {
  const ancora = creaAncore();
  const titoli = [];
  const marked = new Marked({ gfm: true });
  marked.use(footnote({ description: 'Note', headingClass: 'titolo-note', backRefLabel: 'Torna al richiamo della nota {0}' }));
  marked.use({
    renderer: {
      heading({ tokens, depth, text }) {
        const semplice = testoSemplice(text);
        const id = ancora(semplice);
        titoli.push({ livello: depth, testo: semplice, id });
        return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      code: ({ text, lang }) => bloccoCodice(text, lang),
      html: ({ text }) => ribasaHtml(text),
      link({ href, title, tokens }) {
        return `<a href="${esc(ribasa(href))}"${title ? ` title="${esc(title)}"` : ''}>${this.parser.parseInline(tokens)}</a>`;
      },
      image: ({ href, title, text }) => `<img src="${esc(ribasa(href))}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ''}>`,
    },
  });
  const html = marked.parse(corpo)
    .replace(/<table>/g, '<div class="tabella" tabindex="0" role="group" aria-label="Tabella"><table>')
    .replace(/<th([^>]*)><\/th>/g, '<td$1></td>')
    .replace(/<\/table>/g, '</table></div>')
    .replace(/(aria-label="[^"]*)">↩<sup>(\d+)<\/sup>/g, '$1, richiamo $2">↑<sup>$2</sup>')
    .replace(/>↩/g, '>↑');
  return { html, titoli };
}

// ---------- lettura ----------

const indice = leggiIndice();
const presenti = new Set(elencaMd(sorgente));
for (const file of presenti) {
  if (!indice.some((m) => m.file === file)) console.warn(`Ignorato ${file}: non è nell'indice di CONTRATTO.md`);
}
const moduli = indice.map((voce) => {
  const base = { ...voce, pagina: voce.file.replace(/\.md$/, '.html') };
  if (!presenti.has(voce.file)) return { ...base, manca: true, titolo: titoloDaFile(voce.file), prerequisiti: [], titoli: [] };
  let fm;
  try { fm = leggiFrontMatter(readFileSync(join(sorgente, voce.file), 'utf8')); }
  catch (e) { throw new Error(`${voce.file}: ${e.message}`); }
  const dati = fm.dati ?? {};
  return {
    ...base,
    titolo: String(dati.titolo || titoloDaFile(voce.file)),
    durata: Number(dati.durata) || 0,
    prerequisiti: [dati.prerequisiti ?? []].flat().map(Number).filter(Boolean),
    ...rendi(fm.corpo),
  };
});
const perNumero = new Map(moduli.map((m) => [m.n, m]));
const parti = [...new Set(moduli.map((m) => m.parte))]
  .map((nome) => ({ nome, moduli: moduli.filter((m) => m.parte === nome) }));
const nomeParte = (nome) => nome.replace(/^([IVX]+)\s+/, 'Parte $1. ');

// ---------- pagine ----------

const indiceCorso = (attuale) => parti.map((p) => `
      <h2>${esc(nomeParte(p.nome))}</h2>
      <ol>${p.moduli.map((m) => {
    const testo = `<span class="numero">${due(m.n)}</span> <span>${esc(m.titolo)}`;
    return m.manca
      ? `\n        <li class="manca">${testo} <small>da scrivere</small></span></li>`
      : `\n        <li data-modulo="${m.n}"><a href="${m.pagina}"${m === attuale ? ' aria-current="page"' : ''}>${testo}</span></a></li>`;
  }).join('')}
      </ol>`).join('');

function pagina({ titolo, attuale = null, tracciato = false, vetrina = false, laterale = '', contenuto, script = [] }) {
  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titolo)}</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="risorse/tema.css">
<link rel="stylesheet" href="risorse/corso.css">${vetrina ? '\n<link rel="stylesheet" href="risorse/vetrina.css">' : ''}
<script>document.documentElement.classList.add('js');</script>
</head>
<body>
<a class="salta" href="#contenuto">Vai al contenuto</a>
<header class="testata">
  <a href="index.html">Evoluzione del frontend</a>
  <button type="button" id="apri-indice" aria-expanded="false" aria-controls="indice-corso">Indice del corso</button>
</header>
<div class="impianto${laterale ? '' : ' senza-laterale'}${vetrina ? ' larga' : ''}">
  <nav id="indice-corso" class="indice-corso" aria-label="Indice del corso">
    <a class="titolo-corso" href="index.html"${attuale || tracciato || vetrina ? '' : ' aria-current="page"'}>Evoluzione del frontend</a>
    <div class="ricerca" hidden>
      <label for="cerca">Cerca nei titoli</label>
      <input id="cerca" type="search" autocomplete="off" spellcheck="false">
      <p id="esito-ricerca" role="status"></p>
      <ul id="risultati"></ul>
    </div>
    <a class="tracciato" href="evoluzione.html"${tracciato ? ' aria-current="page"' : ''}>Il tracciato dell'evoluzione</a>
    <a class="tracciato" href="macchine.html"${vetrina ? ' aria-current="page"' : ''}>La vetrina, tutte le macchine</a>
    <div id="elenco-moduli">${indiceCorso(attuale)}
    </div>
  </nav>
  ${laterale}
  <main id="contenuto" tabindex="-1">
${contenuto}
  </main>
</div>
<script src="risorse/indice.js"></script>
<script src="risorse/corso.js"></script>
${vetrina ? '<script src="risorse/vetrina.js"></script>\n' : ''}${script.map((s) => `<script src="risorse/demo/${s}.js"></script>\n`).join('')}</body>
</html>
`;
}

const collegaPrerequisiti = (m) => (m.prerequisiti.length
  ? m.prerequisiti.map((n) => {
    const p = perNumero.get(n);
    return p && !p.manca ? `<a href="${p.pagina}" title="${esc(p.titolo)}">${due(n)}</a>` : due(n);
  }).join(', ')
  : 'nessuno');

function paginaModulo(m) {
  const scritti = moduli.filter((x) => !x.manca);
  const i = scritti.indexOf(m);
  const [prec, succ] = [scritti[i - 1], scritti[i + 1]];
  const sezioni = m.titoli.filter((t) => t.livello === 2 || t.livello === 3);
  const demo = DEMO_NOTE.filter((d) => m.html.includes(`data-demo="${d}"`));
  const laterale = `<nav class="indice-pagina" aria-label="In questa pagina">
    <details open><summary>In questa pagina</summary>
    <ul>${sezioni.map((s) => `\n      <li class="livello-${s.livello}"><a href="#${s.id}">${esc(s.testo)}</a></li>`).join('')}
    </ul></details>
  </nav>`;
  const dati = `<dl class="dati">
<div><dt>Parte</dt><dd>${esc(m.parte)}</dd></div>
<div><dt>Tappa</dt><dd>${esc(m.tappa)}</dd></div>
<div><dt>Studio</dt><dd>${m.durata ? durataTesto(m.durata) : 'non indicato'}</dd></div>
<div><dt>Prerequisiti</dt><dd>${collegaPrerequisiti(m)}</dd></div>
</dl>`;
  const corpo = m.html.includes('</h1>') ? m.html.replace('</h1>', () => `</h1>\n${dati}`) : `<h1>${esc(m.titolo)}</h1>\n${dati}\n${m.html}`;
  const contenuto = `<article>
${corpo}
</article>
<p class="completamento" hidden><button type="button" id="completa" data-modulo="${m.n}">Segna come completato</button> <span id="stato-completa" role="status"></span></p>
<nav class="passi" aria-label="Moduli vicini">
${prec ? `<a rel="prev" href="${prec.pagina}"><small>Precedente</small> ${due(prec.n)}. ${esc(prec.titolo)}</a>` : '<span></span>'}
${succ ? `<a rel="next" href="${succ.pagina}"><small>Successivo</small> ${due(succ.n)}. ${esc(succ.titolo)}</a>` : '<span></span>'}
</nav>`;
  return pagina({
    titolo: `${due(m.n)}. ${m.titolo} - Evoluzione del frontend`,
    attuale: m, laterale, contenuto,
    script: demo.length ? ['comune', ...demo] : [],
  });
}

function paginaIndice() {
  const scritti = moduli.filter((m) => !m.manca);
  const mancanti = moduli.length - scritti.length;
  const totale = scritti.reduce((s, m) => s + m.durata, 0);
  const contenuto = `<article class="copertina">
<h1>Evoluzione del frontend</h1>
<p>Una drum machine, scritta sedici volte in undici tappe e cinque ponti: dallo script unico nel browser a jQuery, a React, al rendering sul server e a un'applicazione contemporanea in TypeScript con API e database. Ogni modulo parte dal limite incontrato nel precedente.</p>
<p>${scritti.length} moduli disponibili su ${moduli.length}${totale ? `, ${durataTesto(totale)} di studio stimato` : ''}${mancanti ? `; ${mancanti} ancora da scrivere` : ''}. <span id="avanzamento"></span></p>
<p><a href="evoluzione.html">Il tracciato dell'evoluzione</a> mostra in una pagina che cosa cambia da una tappa all'altra, perché e a quale costo.</p>
<p><a href="macchine.html">La vetrina</a> fa girare tutte le macchine e mette a confronto il codice.</p>
${parti.map((p, i) => {
    const minuti = p.moduli.reduce((s, m) => s + (m.durata ?? 0), 0);
    return `<section aria-labelledby="parte-${i + 1}">
<h2 id="parte-${i + 1}">${esc(nomeParte(p.nome))}</h2>
${minuti ? `<p class="nota">${durataTesto(minuti)} di studio</p>\n` : ''}<ol class="elenco">
${p.moduli.map((m) => (m.manca
      ? `<li class="manca"><span class="numero">${due(m.n)}</span><div><span class="nome">${esc(m.titolo)}</span><p class="nota">Tappa ${esc(m.tappa)}. Da scrivere.</p></div></li>`
      : `<li data-modulo="${m.n}"><span class="numero">${due(m.n)}</span><div><a class="nome" href="${m.pagina}">${esc(m.titolo)}</a><p class="nota">Tappa ${esc(m.tappa)}. ${m.durata ? `${durataTesto(m.durata)}. ` : ''}Prerequisiti: ${collegaPrerequisiti(m)}.</p></div></li>`)).join('\n')}
</ol>
</section>`;
  }).join('\n')}
</article>`;
  return pagina({ titolo: 'Evoluzione del frontend', contenuto });
}

// ---------- vetrina ----------

/** Codice che accende un passo, letto dal file vero: se il file cambia e il punto non si trova, la costruzione si ferma. */
function estraiGesto(m) {
  if (!m.gesto) return null;
  const testo = readFileSync(join(PROGETTO, m.gesto.file), 'utf8').replace(/\r\n/g, '\n');
  const da = testo.indexOf(m.gesto.da);
  if (da < 0) throw new Error(`macchine.mjs, ${m.id}: punto non trovato in ${m.gesto.file}`);
  const righe = testo.slice(da).split('\n').slice(0, m.gesto.righe);
  const margine = Math.min(...righe.filter((r) => r.trim()).map((r) => r.match(/^ */)[0].length));
  return bloccoCodice(righe.map((r) => r.slice(margine)).join('\n'), `${m.gesto.file.split('.').pop()} title="${m.gesto.file}"`);
}

const LINGUE = { '.svelte': 'xml', '.html': 'xml', '.jsx': 'javascript', '.mjs': 'javascript', '.js': 'javascript', '.ts': 'typescript', '.tsx': 'typescript', '.css': 'css', '.json': 'json', '.webmanifest': 'json' };
const SALTATE = new Set(['node_modules', 'dist', '.next', 'out', 'dati', 'prove', 'test', 'librerie']);

/** File scritti a mano di una macchina: prima la pagina, poi il codice, in fondo stili e configurazione. */
function sorgentiDi(m) {
  const radice = m.sorgenti ?? m.cartella.replace(/\/dist$/, '');
  const peso = (f) => (f === 'index.html' ? 0 : f.endsWith('.css') ? 2 : /^[^/]*(json|webmanifest|config\.\w+)$/.test(f) ? 3 : 1);
  const file = readdirSync(join(PROGETTO, radice), { recursive: true, withFileTypes: true })
    .filter((v) => v.isFile() && LINGUE[extname(v.name)] && v.name !== 'package-lock.json' && !/\.test\.\w+$/.test(v.name))
    .map((v) => relative(join(PROGETTO, radice), join(v.parentPath, v.name)).replaceAll('\\', '/'))
    .filter((f) => !f.split('/').some((p) => SALTATE.has(p)))
    .sort((a, b) => peso(a) - peso(b) || (a < b ? -1 : 1));
  const elenco = file.map((nome) => {
    const testo = readFileSync(join(PROGETTO, radice, nome), 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, '');
    return {
      nome, righe: testo.split('\n').length, url: suGitHub(`${radice}/${nome}`),
      html: hljs.highlight(testo, { language: LINGUE[extname(nome)], ignoreIllegals: true }).value,
    };
  });
  if (m.gesto) {
    const testo = readFileSync(join(PROGETTO, m.gesto.file), 'utf8').replace(/\r\n/g, '\n');
    const voce = elenco.find((f) => `${radice}/${f.nome}` === m.gesto.file);
    if (!voce) throw new Error(`macchine.mjs, ${m.id}: ${m.gesto.file} non è fra i sorgenti di ${radice}`);
    const da = testo.slice(0, testo.indexOf(m.gesto.da)).split('\n').length;
    voce.gesto = [da, da + m.gesto.righe - 1];
    voce.urlGesto = suGitHub(m.gesto.file, voce.gesto);
  }
  return { radice, elenco };
}

function paginaVetrina() {
  const pronte = MACCHINE.filter((m) => m.esterna || existsSync(join(PROGETTO, m.cartella, 'index.html')))
    .map((m) => ({ ...m, ancora: `macchina-${m.id.toLowerCase()}`, titolo: `${m.ponte ? 'Ponte' : 'Tappa'} ${m.id}. ${m.nome}`, codice: estraiGesto(m) }));
  const relativa = (p) => relative(uscita, join(PROGETTO, p)).split(/[\\/]/).map(encodeURIComponent).join('/');
  const sezioni = pronte.map((m, i) => {
    const prima = pronte.slice(0, i).reverse().find((x) => x.codice);
    const letture = m.moduli.map((n) => perNumero.get(n)).filter((x) => x && !x.manca)
      .map((x) => `<a href="${x.pagina}">${due(x.n)}. ${esc(x.titolo)}</a>`).join(', ');
    const macchina = m.esterna
      ? `<p>Questa macchina ha un server proprio e vieta di essere incorniciata in un'altra pagina, come spiega il modulo 20. <a href="${m.esterna}" target="_blank" rel="noopener">Apri la tappa ${m.id} in una scheda nuova</a>, dopo averla avviata con <code>npm run avvia</code> nella sua cartella.</p>
<img src="risorse/${m.foto}" alt="La tappa ${m.id} durante la riproduzione">`
      : `<div class="cornice${m.alta ? ' alta' : ''}" data-server="/macchine/${m.id.toLowerCase()}/"${m.daFile ? ` data-file="${relativa(join(m.cartella, 'index.html'))}"` : ''}><p>Questa macchina ha bisogno del server del corso: dalla cartella <code>corso</code> esegui <code>npm run avvia</code> e apri <code>http://localhost:5200/macchine.html</code>.</p></div>`;
    const codice = m.codice
      ? `<div class="confronto">${prima ? `<div><h3>Accendere un passo, prima (${esc(prima.titolo.split('. ')[0].replace('Tappa', 'tappa').replace('Ponte', 'ponte'))})</h3>${prima.codice}</div>` : ''}<div><h3>Accendere un passo, qui</h3>${m.codice}</div></div>`
      : '<p>Il codice che accende un passo è identico a quello della tappa precedente.</p>';
    const { radice, elenco } = sorgentiDi(m);
    writeFileSync(join(risorse, 'codice', `${m.id.toLowerCase()}.js`), `(window.CORSO_CODICE ||= {})[${JSON.stringify(m.id.toLowerCase())}] = ${JSON.stringify(elenco)};\n`);
    const cartella = suGitHub(radice).replace('/blob/', '/tree/');
    const visore = `<h3>Il codice che la genera</h3>
<p>${elenco.length} file in <code>${esc(radice)}</code>${cartella ? `, <a href="${esc(cartella)}" target="_blank" rel="noopener">anche su GitHub</a>` : ''}. ${m.gesto ? 'Le righe evidenziate accendono un passo.' : ''}</p>
<div class="visore" data-codice="${m.id.toLowerCase()}"></div>`;
    const [prec, succ] = [pronte[i - 1], pronte[i + 1]];
    return `<section class="macchina" id="${m.ancora}">
<h2 tabindex="-1">${esc(m.titolo)}</h2>
<p>${esc(m.epoca)}. ${esc(m.novita)}</p>
${macchina}
${m.nota ? `<p class="nota">${esc(m.nota)}</p>\n` : ''}${visore}
${codice}
${letture ? `<p>Per studiarla: ${letture}.</p>` : ''}
<p class="scorri">${prec ? `<a href="#${prec.ancora}">Precedente: ${esc(prec.nome)}</a>` : '<span></span>'}${succ ? `<a href="#${succ.ancora}">Successiva: ${esc(succ.nome)}</a>` : '<span></span>'}</p>
</section>`;
  }).join('\n');
  return pagina({
    titolo: 'La vetrina - Evoluzione del frontend', vetrina: true,
    contenuto: `<article>
<h1>La vetrina</h1>
<p>La stessa drum machine, ${pronte.length} volte. Scegli una versione, suonala, leggi sotto i file che la generano e confronta lo stesso gesto, un clic che accende un passo, con la versione precedente. Le voci tratteggiate sono le tappe ponte, che colmano i passaggi fra le undici tappe principali.</p>
<ol class="linea">
${pronte.map((m) => `<li><a${m.ponte ? ' class="ponte"' : ''} href="#${m.ancora}"><b>${m.ponte ? 'Ponte ' : ''}${m.id}</b> ${esc(m.nome)}<small>${esc(m.epoca)}</small></a></li>`).join('\n')}
</ol>
${sezioni}
</article>`,
  });
}

// ---------- scrittura ----------

const risorse = join(uscita, 'risorse');
mkdirSync(join(risorse, 'demo'), { recursive: true });
mkdirSync(join(risorse, 'codice'), { recursive: true });
// I valori del design system restano nel magazzino della macchina: il progetto ne dichiara solo il nome.
const stile = join(PROGETTO, '.claude', 'craft-stile.json');
const nomeStile = existsSync(stile) ? JSON.parse(readFileSync(stile, 'utf8')).design_system : '';
const foglio = join(homedir(), '.design-systems', nomeStile || '-', 'styles.css');
copyFileSync(existsSync(foglio) ? foglio : join(CORSO, 'tema', 'base.css'), join(risorse, 'tema.css'));
for (const f of ['corso.css', 'corso.js', 'vetrina.css', 'vetrina.js']) copyFileSync(join(CORSO, 'tema', f), join(risorse, f));
for (const f of ['confronto-tappe.png', 'tappa-10.png']) copyFileSync(join(CORSO, 'misure', f), join(risorse, f));
for (const f of readdirSync(join(CORSO, 'demo')).filter((x) => x.endsWith('.js'))) {
  copyFileSync(join(CORSO, 'demo', f), join(risorse, 'demo', f));
}
const ricerca = moduli.filter((m) => !m.manca).map((m) => ({
  n: m.n, titolo: m.titolo, pagina: m.pagina,
  sezioni: m.titoli.filter((t) => t.livello === 2 || t.livello === 3).map((t) => [t.testo, t.id]),
}));
writeFileSync(join(risorse, 'indice.js'), `window.CORSO_INDICE = ${JSON.stringify(ricerca)};\n`);
writeFileSync(join(uscita, 'index.html'), paginaIndice());
// Il tracciato sta fuori da moduli/, e i suoi collegamenti partono dalla cartella del corso.
const tracciato = rendi(readFileSync(join(CORSO, 'EVOLUZIONE.md'), 'utf8').replaceAll('](moduli/', '](')
  .replaceAll('](README.md#da-dove-cominciare)', '](../sito/macchine.html)'));
// Nella prima tabella ogni macchina porta alla vetrina, dove si suona e se ne legge tutto il codice.
const tracciatoHtml = tracciato.html.replace(/src="[^"]*confronto-tappe\.png"/, 'src="risorse/confronto-tappe.png"')
  .replace(/<table>[\s\S]*?<\/table>/, (tabella) => tabella.replace(
    /<tr>\s*<td>(?:(\d+) |Ponte ([A-E]), )([^<]*)<\/td>/g,
    (_, n, p, nome) => `<tr>\n<td><a href="macchine.html#macchina-${(n ?? p).toLowerCase()}">${n ?? `Ponte ${p},`} ${nome}</a></td>`,
  ));
writeFileSync(join(uscita, 'evoluzione.html'), pagina({
  titolo: "Il tracciato dell'evoluzione - Evoluzione del frontend", tracciato: true, contenuto: `<article>\n${tracciatoHtml}\n</article>`,
}));
writeFileSync(join(uscita, 'macchine.html'), paginaVetrina());
for (const m of moduli.filter((x) => !x.manca)) writeFileSync(join(uscita, m.pagina), paginaModulo(m));
console.log(`${ricerca.length} moduli su ${moduli.length} scritti in ${uscita}`);
