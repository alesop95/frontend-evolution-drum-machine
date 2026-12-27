import { leggiBrano, PATTERN_VUOTO } from './brano.ts';
import { NOMI_PATTERN, PASSI, SEQUENZA_MAX, VOCI, type Brano, type Pattern } from './tipi.ts';

/*
 * Due versioni, entrambe vive. La 1 è quella nata con un solo pattern: versione, tempo, swing e un blocco,
 * 34 byte. La 2 ha un blocco per ognuno dei quattro pattern, poi la sequenza: quanti elementi, e due bit
 * l'uno. Un brano che sta nella 1 si scrive nella 1: l'indirizzo resta corto e lo aprono anche le pagine vecchie.
 * Un blocco: sei volumi, un bit di silenziamento per traccia, poi 96 passi da due bit. L'ordine è quello di
 * VOCI e di NOMI_PATTERN: cambiarlo richiede una versione nuova.
 */
const TESTA = 3;
const MUTE = VOCI.length;
const BLOCCO = MUTE + 1 + (VOCI.length * PASSI) / 4;
const QUANTI = TESTA + NOMI_PATTERN.length * BLOCCO;
const BYTE = { 1: TESTA + BLOCCO, 2: QUANTI + 1 + SEQUENZA_MAX / 4 } as const;

/*
 * Swing e volumi viaggiano in centesimi. I cursori si muovono di 0,01, quindi ciò che nasce
 * dall'interfaccia torna esatto; un valore qualunque perde al più mezzo centesimo.
 */
export const TOLLERANZA = 0.005;
const inCentesimi = (valore: number): number => Math.round(valore * 100);

export type Lettura = { readonly brano: Brano } | { readonly errore: string };

export function codifica(brano: Brano): string {
  const { pattern, sequenza } = brano;
  const versione = soloA(brano) ? 1 : 2;
  const byte = new Uint8Array(BYTE[versione]);
  byte[0] = versione;
  byte[1] = brano.bpm;
  byte[2] = inCentesimi(brano.swing);
  if (versione === 1) scriviPattern(byte.subarray(TESTA), pattern.A);
  else {
    NOMI_PATTERN.forEach((nome, i) => scriviPattern(byte.subarray(TESTA + i * BLOCCO), pattern[nome]));
    byte[QUANTI] = sequenza.length;
    sequenza.forEach((nome, i) => scriviCoppia(byte, QUANTI + 1, i, NOMI_PATTERN.indexOf(nome)));
  }
  // base64url: + e / diventano - e _, che in un indirizzo non vanno protetti.
  return btoa(String.fromCharCode(...byte)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export function decodifica(testo: string): Lettura {
  const byte = inByte(testo);
  const versione = byte?.[0];
  // La versione prima della lunghezza: un formato futuro può essere più lungo, e non è un errore di copia.
  if (versione !== undefined && versione !== 1 && versione !== 2) {
    return { errore: 'è scritto in una versione che questa pagina non conosce' };
  }
  if (!byte || !versione || byte.length !== BYTE[versione]) return { errore: 'è incompleto o contiene caratteri estranei' };

  // Il valore 3 occupa due bit come gli altri: lo ferma leggiBrano, come per ogni dato esterno.
  const comune = { bpm: byte[1], swing: byte[2]! / 100 };
  const brano = leggiBrano(versione === 1
    ? { ...comune, tracce: leggiBlocco(byte.subarray(TESTA)) }
    : {
      ...comune,
      pattern: Object.fromEntries(NOMI_PATTERN.map((nome, i) => [nome, leggiBlocco(byte.subarray(TESTA + i * BLOCCO))])),
      sequenza: Array.from({ length: byte[QUANTI]! }, (_, i) => NOMI_PATTERN[leggiCoppia(byte, QUANTI + 1, i)]),
    });
  // leggiBrano riporta nei limiti i numeri fuori scala. Qui un numero fuori scala è un codice guasto:
  // ricodificando non si ritrova il testo di partenza.
  if (!brano || codifica(brano) !== testo) return { errore: 'contiene valori non ammessi' };
  return { brano };
}

const VUOTO = JSON.stringify(PATTERN_VUOTO);
const soloA = ({ pattern: { B, C, D }, sequenza }: Brano): boolean =>
  sequenza.length === 1 && sequenza[0] === 'A' && [B, C, D].every((p) => JSON.stringify(p) === VUOTO);

/* Numeri da 0 a 3, quattro per byte. */
const scriviCoppia = (byte: Uint8Array, da: number, n: number, valore: number): void => {
  byte[da + (n >> 2)]! |= valore << ((n % 4) * 2);
};
const leggiCoppia = (byte: Uint8Array, da: number, n: number): number => (byte[da + (n >> 2)]! >> ((n % 4) * 2)) & 3;

function scriviPattern(blocco: Uint8Array, pattern: Pattern): void {
  pattern.forEach((traccia, riga) => {
    blocco[riga] = inCentesimi(traccia.volume);
    if (traccia.muta) blocco[MUTE]! |= 1 << riga;
    traccia.passi.forEach((valore, passo) => scriviCoppia(blocco, MUTE + 1, riga * PASSI + passo, valore));
  });
}

const leggiBlocco = (blocco: Uint8Array): unknown =>
  VOCI.map((voce, riga) => ({
    voce,
    volume: blocco[riga]! / 100,
    muta: ((blocco[MUTE]! >> riga) & 1) === 1,
    passi: Array.from({ length: PASSI }, (_, passo) => leggiCoppia(blocco, MUTE + 1, riga * PASSI + passo)),
  }));

function inByte(testo: string): Uint8Array | null {
  // atob tollera spazi e a capo: si controlla l'alfabeto prima.
  if (!/^[\w-]*$/.test(testo)) return null;
  try {
    return Uint8Array.from(atob(testo.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}
