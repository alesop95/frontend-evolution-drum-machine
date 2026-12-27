/* Laboratorio 20 - Soluzione di riferimento. */

const bene = (valore) => ({ ok: true, valore });
const male = (messaggio) => ({ ok: false, problemi: [{ percorso: [], messaggio }] });
const sotto = (chiave, problemi) => problemi.map((p) => ({ ...p, percorso: [chiave, ...p.percorso] }));

export const testo = ({ min = 0, max = Infinity } = {}) => (dato) => {
  if (typeof dato !== 'string') return male('atteso un testo');
  if (dato.length < min) return male(`almeno ${min} caratteri`);
  if (dato.length > max) return male(`al massimo ${max} caratteri`);
  return bene(dato);
};

export const numero = ({ min = -Infinity, max = Infinity, intero = false } = {}) => (dato) => {
  if (typeof dato !== 'number' || !Number.isFinite(dato)) return male('atteso un numero');
  if (intero && !Number.isInteger(dato)) return male('atteso un numero intero');
  if (dato < min) return male(`almeno ${min}`);
  if (dato > max) return male(`al massimo ${max}`);
  return bene(dato);
};

export const elenco = (schema, { max = Infinity } = {}) => (dato) => {
  if (!Array.isArray(dato)) return male('atteso un elenco');
  // Il limite viene prima degli elementi: un elenco enorme non deve costare un esame completo.
  if (dato.length > max) return male(`al massimo ${max} elementi`);
  const valori = [];
  const problemi = [];
  // Array.from visita anche i buchi, che map e forEach salterebbero.
  Array.from(dato).forEach((elemento, i) => {
    const esito = schema(elemento);
    if (esito.ok) valori.push(esito.valore);
    else problemi.push(...sotto(i, esito.problemi));
  });
  return problemi.length ? { ok: false, problemi } : bene(valori);
};

export const oggetto = (forma) => (dato) => {
  if (typeof dato !== 'object' || dato === null || Array.isArray(dato)) return male('atteso un oggetto');
  const valore = {};
  const problemi = [];
  for (const [chiave, schema] of Object.entries(forma)) {
    if (!Object.hasOwn(dato, chiave)) {
      problemi.push({ percorso: [chiave], messaggio: 'campo mancante' });
      continue;
    }
    const esito = schema(dato[chiave]);
    if (esito.ok) valore[chiave] = esito.valore;
    else problemi.push(...sotto(chiave, esito.problemi));
  }
  for (const chiave of Object.keys(dato)) {
    if (!Object.hasOwn(forma, chiave)) problemi.push({ percorso: [chiave], messaggio: 'campo non previsto' });
  }
  return problemi.length ? { ok: false, problemi } : bene(valore);
};

export const scriviPercorso = (percorso) =>
  percorso.reduce((s, p) => (typeof p === 'number' ? `${s}[${p}]` : s ? `${s}.${p}` : p), '');

const ENTITA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const perHtml = (valore) => String(valore).replace(/[&<>"']/g, (c) => ENTITA[c]);

export function perCollegamento(indirizzo) {
  // Il parser degli URL toglie spazi, tabulazioni e a capo come fa il browser: un confronto sul testo no.
  const base = 'https://base.invalid/';
  if (!URL.canParse(indirizzo, base)) return null;
  const url = new URL(indirizzo, base);
  return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? indirizzo : null;
}

export const perScript = (dato) =>
  JSON.stringify(dato).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
