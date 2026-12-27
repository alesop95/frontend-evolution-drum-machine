import {
  BPM_MAX, BPM_MIN, NOMI_PATTERN, PASSI, SEQUENZA_MAX, SWING_MAX, VOCI,
  type Brano, type Intensita, type NomePattern, type Pattern, type Sequenza, type Traccia, type Voce,
} from './tipi.ts';

export const limita = (valore: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, valore));

/* 'X' accento, 'x' normale, qualunque altro carattere silenzio: un ritmo si legge a occhio. */
export function daNotazione(notazione: string): Intensita[] {
  return Array.from({ length: PASSI }, (_, i) => {
    const segno = notazione[i];
    return segno === 'X' ? 2 : segno === 'x' ? 1 : 0;
  });
}

const VOLUMI: Record<Voce, number> = {
  kick: 0.9, snare: 0.7, hat: 0.45, clap: 0.6, tom: 0.7, perc: 0.35,
};

const patternDa = (ritmi: Partial<Record<Voce, string>>): Pattern =>
  VOCI.map((voce): Traccia => ({
    voce,
    passi: daNotazione(ritmi[voce] ?? ''),
    volume: VOLUMI[voce],
    muta: false,
  }));

export const PATTERN_VUOTO: Pattern = patternDa({});

/* Un brano com'era prima dei pattern: uno solo, suonato in continuazione. */
const conUnPattern = (bpm: number, swing: number, A: Pattern): Brano =>
  ({ bpm, swing, pattern: { A, B: PATTERN_VUOTO, C: PATTERN_VUOTO, D: PATTERN_VUOTO }, sequenza: ['A'] });

const componi = (bpm: number, swing: number, ritmi: Partial<Record<Voce, string>>): Brano =>
  conUnPattern(bpm, swing, patternDa(ritmi));

export const MODELLI = [
  {
    nome: 'Quattro quarti',
    brano: componi(120, 0, {
      kick: 'X---X---X---X---',
      hat: '--x---x---x---x-',
      clap: '----x-------x---',
    }),
  },
  {
    nome: 'Boom bap',
    brano: componi(88, 0.33, {
      kick: 'X------x--x-----',
      snare: '----X-------X---',
      hat: 'x-x-x-x-x-x-x-xx',
    }),
  },
  {
    nome: 'Clave 3-2',
    brano: componi(104, 0, {
      kick: 'X-----x-X-----x-',
      tom: '----------x-x---',
      perc: 'X--X--X---X-X---',
      hat: 'x-x-x-x-x-x-x-x-',
    }),
  },
] as const satisfies readonly { nome: string; brano: Brano }[];

export const BRANO_INIZIALE: Brano = MODELLI[0].brano;

/*
 * Confine con l'esterno. Ciò che arriva da localStorage ha tipo `unknown`: può averlo scritto una
 * versione precedente o l'utente. Un `as Brano` direbbe al compilatore di fidarsi, qui si controlla.
 * Un brano senza `pattern` è del formato precedente, che aveva le tracce al primo livello.
 */
export function leggiBrano(dato: unknown): Brano | null {
  if (!eOggetto(dato) || !eNumero(dato['bpm']) || !eNumero(dato['swing'])) return null;
  const bpm = limita(Math.round(dato['bpm']), BPM_MIN, BPM_MAX);
  const swing = limita(dato['swing'], 0, SWING_MAX);

  const grezzi = dato['pattern'];
  if (grezzi === undefined) {
    const unico = leggiPattern(dato['tracce']);
    return unico && conUnPattern(bpm, swing, unico);
  }
  if (!eOggetto(grezzi)) return null;
  const [A, B, C, D] = NOMI_PATTERN.map((nome) => leggiPattern(grezzi[nome]));
  const sequenza = leggiSequenza(dato['sequenza']);
  return A && B && C && D && sequenza ? { bpm, swing, pattern: { A, B, C, D }, sequenza } : null;
}

function leggiSequenza(dato: unknown): Sequenza | null {
  if (!Array.isArray(dato) || dato.length > SEQUENZA_MAX || !dato.every(eNomePattern)) return null;
  const [prima, ...altre] = dato;
  return prima === undefined ? null : [prima, ...altre];
}

function leggiPattern(grezze: unknown): Pattern | null {
  if (!Array.isArray(grezze)) return null;

  const tracce: Traccia[] = [];
  for (const voce of VOCI) {
    const traccia: unknown = grezze.find((t: unknown) => eOggetto(t) && t['voce'] === voce);
    if (!eOggetto(traccia) || !eNumero(traccia['volume']) || typeof traccia['muta'] !== 'boolean') return null;
    const passi = traccia['passi'];
    if (!Array.isArray(passi) || passi.length !== PASSI || !passi.every(eIntensita)) return null;
    tracce.push({ voce, passi, volume: limita(traccia['volume'], 0, 1), muta: traccia['muta'] });
  }
  return tracce;
}

const eOggetto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const eNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const eNomePattern = (v: unknown): v is NomePattern => NOMI_PATTERN.some((nome) => nome === v);
const eIntensita = (v: unknown): v is Intensita => v === 0 || v === 1 || v === 2;
