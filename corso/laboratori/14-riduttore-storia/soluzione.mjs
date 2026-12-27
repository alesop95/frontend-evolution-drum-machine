/* Laboratorio 14 - soluzione */

export const PROFONDITA = 50;

const limita = (valore, min, max) => Math.min(max, Math.max(min, valore));
const SUCCESSIVA = [1, 2, 0];

export function riduci(brano, azione) {
  switch (azione.tipo) {
    case 'passo/cicla':
      return suTraccia(brano, azione.voce, (t) => (azione.passo in t.passi
        ? { ...t, passi: t.passi.map((v, i) => (i === azione.passo ? SUCCESSIVA[v] : v)) }
        : t));
    case 'traccia/volume': {
      const volume = limita(azione.volume, 0, 1);
      return suTraccia(brano, azione.voce, (t) => (t.volume === volume ? t : { ...t, volume }));
    }
    case 'brano/bpm': {
      const bpm = limita(Math.round(azione.bpm), 60, 200);
      return bpm === brano.bpm ? brano : { ...brano, bpm };
    }
    case 'brano/carica':
      return azione.brano;
    default:
      throw new Error(`Azione non gestita: ${azione.tipo}`);
  }
}

function suTraccia(brano, voce, cambia) {
  const i = brano.tracce.findIndex((t) => t.voce === voce);
  if (i < 0) return brano;
  const nuova = cambia(brano.tracce[i]);
  // Il controllo sta qui, una volta per tutte le azioni sulle tracce.
  return nuova === brano.tracce[i] ? brano : { ...brano, tracce: brano.tracce.with(i, nuova) };
}

export const nuovaStoria = (presente) => ({ passato: [], presente, futuro: [], gesto: null });

export function riduciStoria(storia, azione) {
  const { passato, presente, futuro } = storia;
  switch (azione.tipo) {
    case 'annulla':
      if (passato.length === 0) return storia;
      return { passato: passato.slice(0, -1), presente: passato.at(-1), futuro: [presente, ...futuro], gesto: null };
    case 'ripeti':
      if (futuro.length === 0) return storia;
      return { passato: [...passato, presente], presente: futuro[0], futuro: futuro.slice(1), gesto: null };
    case 'gesto/fine':
      return storia.gesto === null ? storia : { ...storia, gesto: null };
    default: {
      const nuovo = riduci(presente, azione);
      if (nuovo === presente) return storia;
      const gesto = gestoDi(azione);
      if (gesto !== null && gesto === storia.gesto) return { ...storia, presente: nuovo, futuro: [] };
      return { passato: [...passato, presente].slice(-PROFONDITA), presente: nuovo, futuro: [], gesto };
    }
  }
}

function gestoDi(azione) {
  if (azione.tipo === 'brano/bpm') return 'bpm';
  if (azione.tipo === 'traccia/volume') return `volume:${azione.voce}`;
  return null;
}
