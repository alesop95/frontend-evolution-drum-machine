import test from 'node:test';
import assert from 'node:assert/strict';

const { casi } = await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

/*
  Leggere i guasti qui sotto toglie il gusto dell'esercizio: i messaggi danno solo un numero.
*/
const colpi = (brano, passo, tempo, { muta = true, accento = 1, conVolume = true } = {}) =>
  brano.tracce.flatMap((t) => {
    const v = t.passi[passo] ?? 0;
    if ((muta && t.muta) || v === 0) return [];
    return [{ voce: t.voce, tempo, guadagno: (v === 2 ? accento : 0.65) * (conVolume ? t.volume : 1) }];
  });

/* Una sola implementazione con punti di guasto: ogni mutante ne cambia uno. */
function crea(guasto = {}) {
  const {
    durataDi = (bpm) => 60 / bpm / 4,
    dentro = (tempo, orizzonte) => tempo < orizzonte,
    ritarda = (passo) => passo % 2 === 1,
    accumula = false, arretrati = false, giro = 16, riaggancia = false, scrive = false, opzioni,
  } = guasto;
  return (brano, cursore, adesso, orizzonte) => {
    const durata = durataDi(brano.bpm);
    const passi = [];
    let { passo, tempo } = cursore;
    if (riaggancia && tempo < adesso) tempo = adesso;
    while (dentro(tempo, orizzonte)) {
      const effettivo = ritarda(passo) ? tempo + brano.swing * durata : tempo;
      if (arretrati || effettivo >= adesso) {
        passi.push({ passo, tempo: effettivo, colpi: colpi(brano, passo, effettivo, opzioni) });
      }
      passo = (passo + 1) % giro;
      tempo = (accumula ? effettivo : tempo) + durata;
    }
    if (scrive) { cursore.passo = passo; cursore.tempo = tempo; return { passi, cursore }; }
    return { passi, cursore: { passo, tempo } };
  };
}

/* Corretta anche questa: moltiplica invece di sommare, quindi gli ultimi bit possono differire. */
function perMoltiplicazione(brano, { passo, tempo }, adesso, orizzonte) {
  const durata = 15 / brano.bpm;
  const passi = [];
  let n = 0;
  for (; tempo + n * durata < orizzonte; n++) {
    const indice = (passo + n) % 16;
    const istante = tempo + (n + (indice % 2) * brano.swing) * durata;
    if (istante >= adesso) passi.push({ colpi: colpi(brano, indice, istante), tempo: istante, passo: indice });
  }
  return { cursore: { tempo: tempo + n * durata, passo: (passo + n) % 16 }, passi };
}

const GIUSTE = [crea(), perMoltiplicazione];
const MUTANTI = [
  crea({ dentro: (tempo, orizzonte) => tempo <= orizzonte }),
  crea({ accumula: true }),
  crea({ arretrati: true }),
  crea({ riaggancia: true }),
  crea({ giro: 15 }),
  crea({ ritarda: (passo) => passo % 2 === 0 }),
  crea({ durataDi: (bpm) => 60 / bpm }),
  crea({ opzioni: { accento: 0.65 } }),
  crea({ opzioni: { conVolume: false } }),
  crea({ opzioni: { muta: false } }),
  crea({ scrive: true }),
];

/*
  Un guasto scrive sul cursore che riceve: se due casi condividono la stessa costante, il secondo la
  troverebbe già alterata e il suo esito dipenderebbe dal primo. Finito il caso, si rimette com'era.
*/
const supera = (caso, pianifica) => {
  const prestati = new Map();
  const annotata = (brano, cursore, ...finestra) => {
    if (!prestati.has(cursore)) prestati.set(cursore, { ...cursore });
    return pianifica(brano, cursore, ...finestra);
  };
  try {
    caso.prova(annotata);
    return true;
  } catch {
    return false;
  } finally {
    for (const [cursore, prima] of prestati) if (!Object.isFrozen(cursore)) Object.assign(cursore, prima);
  }
};

test('ci sono dei casi, ciascuno con un nome', () => {
  assert.ok(casi.length > 0);
  for (const c of casi) assert.ok(c.nome && typeof c.prova === 'function');
});

GIUSTE.forEach((pianifica, i) => {
  test(`l'implementazione corretta ${i + 1} supera tutti i casi`, () => {
    for (const c of casi) assert.doesNotThrow(() => c.prova(pianifica), `caso troppo severo o sbagliato: ${c.nome}`);
  });
});

MUTANTI.forEach((pianifica, i) => {
  test(`il mutante ${i + 1} viene scoperto`, () => {
    assert.ok(casi.some((c) => !supera(c, pianifica)), 'è sopravvissuto: nessun caso se ne accorge');
  });
});

test('nessun caso è inutile', () => {
  const inutili = casi.filter((c) => MUTANTI.every((m) => supera(c, m))).map((c) => c.nome);
  assert.deepEqual(inutili, [], 'questi casi passano con qualunque guasto');
});
