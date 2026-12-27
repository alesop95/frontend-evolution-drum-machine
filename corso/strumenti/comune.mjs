// Parti condivise da costruisci.mjs e controlla.mjs.
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CORSO = realpathSync.native(dirname(dirname(fileURLToPath(import.meta.url))));
export const PROGETTO = dirname(CORSO);
export const DEMO_NOTE = ['inviluppo', 'jitter', 'riconciliazione', 'cascata'];

/** Indice dei moduli, letto dalla tabella di CONTRATTO.md: unica fonte per numeri, file e parti. */
export function leggiIndice() {
  const testo = readFileSync(join(CORSO, 'CONTRATTO.md'), 'utf8');
  const righe = [...testo.matchAll(/^\|\s*(\d+)\s*\|\s*`([^`]+\.md)`\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|/gm)];
  if (!righe.length) throw new Error('CONTRATTO.md: tabella dei moduli non trovata');
  return righe.map(([, n, file, parte, tappa]) => ({ n: Number(n), file, parte, tappa }));
}

export function elencaMd(cartella) {
  return readdirSync(cartella).filter((f) => f.endsWith('.md')).sort();
}

function scalare(testo) {
  const t = testo.trim();
  const virgolette = t.match(/^"(.*)"$/) ?? t.match(/^'(.*)'$/);
  if (virgolette) return virgolette[1];
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : t;
}

/**
 * Front matter nel sottoinsieme YAML usato dal corso: scalari, liste [a, b] e liste "- a".
 * Restituisce dati, corpo, riga di ogni chiave e numero di righe che precedono il corpo.
 */
export function leggiFrontMatter(sorgente) {
  const testo = sorgente.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const m = testo.match(/^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  if (!m) return { dati: null, corpo: testo, righe: {}, scarto: 0 };
  const dati = {};
  const righe = {};
  let chiave = null;
  m[1].split('\n').forEach((riga, i) => {
    if (!riga.trim() || /^\s*#/.test(riga)) return;
    const voce = riga.match(/^\s*-\s+(.*)$/);
    if (voce && chiave) {
      if (!Array.isArray(dati[chiave])) dati[chiave] = [];
      dati[chiave].push(scalare(voce[1]));
      return;
    }
    const coppia = riga.match(/^([\w-]+):\s*(.*)$/);
    if (!coppia) throw new Error(`front matter non leggibile alla riga ${i + 2}: ${riga}`);
    chiave = coppia[1];
    righe[chiave] = i + 2;
    const valore = coppia[2].trim();
    const lista = valore.match(/^\[(.*)\]$/);
    if (lista) dati[chiave] = lista[1].trim() ? lista[1].split(',').map(scalare) : [];
    else dati[chiave] = valore === '' ? [] : scalare(valore);
  });
  return { dati, corpo: testo.slice(m[0].length), righe, scarto: m[0].split('\n').length - 1 };
}

/** Restituisce una funzione che dà identificatori unici dentro una pagina. */
export function creaAncore() {
  const viste = new Map();
  return (testo) => {
    const base = testo.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sezione';
    const n = viste.get(base) ?? 0;
    viste.set(base, n + 1);
    return n ? `${base}-${n + 1}` : base;
  };
}

/** Testo semplice di un titolo Markdown: toglie codice, enfasi, collegamenti e richiami di nota. */
export function testoSemplice(md) {
  return md.replace(/\[\^[^\]]+\]/g, '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*]/g, '').replace(/\s+/g, ' ').trim();
}

/** Titolo provvisorio ricavato dal nome del file, per i moduli non ancora scritti. */
export function titoloDaFile(file) {
  const t = file.replace(/^\d+-/, '').replace(/\.md$/, '').replace(/-/g, ' ')
    .replace(/\b(amd|mvc|ssr|ssg|isr|rsc|es)\b/g, (s) => s.toUpperCase());
  return t[0].toUpperCase() + t.slice(1);
}

export function titoloBlocco(info) {
  const m = (info ?? '').match(/\btitle=(?:"([^"]*)"|'([^']*)')/);
  return m ? m[1] ?? m[2] : '';
}

/** Indirizzo del repository, da package.json; vuoto finché non è pubblicato. */
export const REPO = (JSON.parse(readFileSync(join(CORSO, 'package.json'), 'utf8')).repository?.url ?? '')
  .replace(/^git\+/, '').replace(/\.git$/, '');

/** Pagina GitHub di un file (percorso dalla radice del progetto), con le righe se si conoscono. */
export function suGitHub(percorso, righe) {
  if (!REPO) return '';
  const testo = percorso.endsWith('.md') && righe ? '?plain=1' : '';
  return `${REPO}/blob/main/${percorso.split('/').map(encodeURIComponent).join('/')}${testo}${righe ? `#L${righe[0]}-L${righe[1]}` : ''}`;
}

export const normalizza = (s) => s.trim().replace(/\s+/g, ' ');
export const SALTO = /^(?:\/\/|\/\*|\{\s*\/\*|<!--|#)\s*(?:\.\.\.|…)/;

/** Prima e ultima riga di un estratto dentro il file da cui viene, oppure null. Accetta i salti "// ...". */
export function trovaRighe(estratto, originale) {
  const piene = originale.split(/\r?\n/).map((r, i) => ({ n: i + 1, t: normalizza(r) })).filter((r) => r.t);
  const segmenti = [[]];
  for (const r of estratto.split(/\r?\n/).map(normalizza)) {
    if (SALTO.test(r)) segmenti.push([]);
    else if (r) segmenti.at(-1).push(r);
  }
  let da = 0;
  let prima = 0;
  let ultima = 0;
  for (const s of segmenti.filter((x) => x.length)) {
    let i = da;
    while (i + s.length <= piene.length && !s.every((t, k) => piene[i + k].t === t)) i += 1;
    if (i + s.length > piene.length) return null;
    prima ||= piene[i].n;
    da = i + s.length;
    ultima = piene[da - 1].n;
  }
  return prima ? [prima, ultima] : null;
}
