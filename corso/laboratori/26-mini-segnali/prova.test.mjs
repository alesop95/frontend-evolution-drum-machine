import test from 'node:test';
import assert from 'node:assert/strict';

const { segnale, effetto, derivato, raggruppa } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

/* Effetto che annota ciò che vede: il diario è la prova. */
function annota(leggi) {
  const visti = [];
  const ferma = effetto(() => { visti.push(leggi()); });
  return { visti, ferma };
}

test('1. la lettura registra, la scrittura risveglia', () => {
  const bpm = segnale(120);
  const muto = segnale(false);
  const { visti } = annota(bpm.leggi);
  assert.deepEqual(visti, [120], 'la prima esecuzione è immediata');
  bpm.scrivi(140);
  assert.equal(bpm.leggi(), 140);
  assert.deepEqual(visti, [120, 140]);
  muto.scrivi(true);
  assert.deepEqual(visti, [120, 140], 'un segnale non letto non risveglia');
  bpm.scrivi(140);
  assert.deepEqual(visti, [120, 140], 'stesso valore, nessun risveglio');
});

test('1. sedici segnali, un clic, un solo risveglio', () => {
  const passi = Array.from({ length: 16 }, () => segnale(false));
  const risvegliati = [];
  passi.forEach((passo, i) => effetto(() => { passo.leggi(); risvegliati.push(i); }));
  risvegliati.length = 0;
  passi[5].scrivi(true);
  assert.deepEqual(risvegliati, [5]);
});

test('1. NaN è uguale a se stesso, e leggere due volte non raddoppia', () => {
  const s = segnale(NaN);
  let volte = 0;
  effetto(() => { s.leggi(); s.leggi(); volte += 1; });
  s.scrivi(NaN);
  assert.equal(volte, 1);
  s.scrivi(0);
  assert.equal(volte, 2);
});

test('2. le dipendenze sono quelle dell\'ultima esecuzione', () => {
  const suona = segnale(true);
  const passo = segnale(0);
  const { visti } = annota(() => (suona.leggi() ? passo.leggi() : 'fermo'));
  suona.scrivi(false);
  passo.scrivi(1);
  assert.deepEqual(visti, [0, 'fermo'], 'da fermo il passo non deve risvegliare');
  suona.scrivi(true);
  passo.scrivi(2);
  assert.deepEqual(visti, [0, 'fermo', 1, 2], 'tornato in uso, il passo risveglia di nuovo');
});

test('2. la pulizia precede ogni nuova esecuzione e chiude alla fermata', () => {
  const bpm = segnale(120);
  const altro = segnale(0);
  const diario = [];
  const ferma = effetto(() => {
    const valore = bpm.leggi();
    diario.push(`avvia ${valore}`);
    return () => { altro.leggi(); diario.push(`ferma ${valore}`); };
  });
  bpm.scrivi(140);
  assert.deepEqual(diario, ['avvia 120', 'ferma 120', 'avvia 140']);
  altro.scrivi(1);
  assert.equal(diario.length, 3, 'ciò che la pulizia legge non è una dipendenza');
  ferma();
  ferma();
  bpm.scrivi(160);
  assert.deepEqual(diario.slice(3), ['ferma 140'], 'una sola pulizia, poi silenzio');
});

test('2. un effetto creato dentro un altro non gli ruba le letture', () => {
  const a = segnale(1);
  const b = segnale(1);
  let esterno = 0;
  const ferma = effetto(() => {
    const fermaInterno = effetto(() => { a.leggi(); });
    b.leggi();
    esterno += 1;
    return fermaInterno;
  });
  b.scrivi(2);
  assert.equal(esterno, 2, 'la lettura dopo l\'effetto interno appartiene all\'esterno');
  a.scrivi(2);
  assert.equal(esterno, 2, 'la lettura interna non appartiene all\'esterno');
  ferma();
});

test('2. un effetto che lancia non zittisce gli altri', () => {
  const s = segnale(0);
  effetto(() => { if (s.leggi() === 1) throw new Error('ahi'); });
  const { visti } = annota(s.leggi);
  assert.throws(() => s.scrivi(1), /ahi/);
  s.scrivi(2);
  assert.deepEqual(visti, [0, 1, 2]);
});

test('3. pigro e memorizzato', () => {
  const bpm = segnale(120);
  let calcoli = 0;
  const intervallo = derivato(() => { calcoli += 1; return 60000 / bpm.leggi(); });
  assert.equal(calcoli, 0, 'nessuno ha letto');
  assert.equal(intervallo.leggi(), 500);
  assert.equal(intervallo.leggi(), 500);
  assert.equal(calcoli, 1);
  bpm.scrivi(100);
  bpm.scrivi(200);
  assert.equal(calcoli, 1, 'due scritture senza letture non calcolano');
  assert.equal(intervallo.leggi(), 300);
  assert.equal(calcoli, 2);
});

test('3. catena di derivati, e risultato uguale che ferma la propagazione', () => {
  const corrente = segnale(0);
  let calcoli = 0;
  const gruppo = derivato(() => Math.floor(corrente.leggi() / 4));
  const nome = derivato(() => { calcoli += 1; return ['rosso', 'arancio', 'giallo', 'bianco'][gruppo.leggi()]; });
  const { visti } = annota(nome.leggi);
  for (let i = 1; i < 16; i++) corrente.scrivi(i);
  assert.deepEqual(visti, ['rosso', 'arancio', 'giallo', 'bianco']);
  assert.equal(calcoli, 4, 'il gruppo cambia quattro volte, non sedici');
});

test('3. dipendenze dinamiche: il ramo abbandonato non si calcola', () => {
  const lista = segnale(['kick']);
  let aVuoto = 0;
  const primo = derivato(() => {
    if (!lista.leggi().length) aVuoto += 1;
    return lista.leggi()[0];
  });
  const piena = derivato(() => lista.leggi().length > 0);
  const { visti } = annota(() => (piena.leggi() ? primo.leggi() : 'niente'));
  lista.scrivi([]);
  lista.scrivi(['snare']);
  assert.deepEqual(visti, ['kick', 'niente', 'snare']);
  assert.equal(aVuoto, 0, 'la condizione si controlla prima di ciò che protegge');
});

test('3. un calcolo che lancia non lascia il lettore appeso', () => {
  const a = segnale(1);
  const rotto = derivato(() => { a.leggi(); throw new Error('rotto'); });
  assert.throws(rotto.leggi, /rotto/);
  const b = segnale(1);
  let calcoli = 0;
  const sano = derivato(() => { calcoli += 1; return b.leggi(); });
  sano.leggi();
  a.scrivi(2);
  sano.leggi();
  assert.equal(calcoli, 1);
  assert.throws(rotto.leggi, /rotto/, 'l\'errore non si trasforma in un valore');
});

test('3. dopo un errore si riprova quando cambia una dipendenza', () => {
  const testo = segnale('{');
  const dati = derivato(() => JSON.parse(testo.leggi()));
  const { visti } = annota(() => { try { return dati.leggi(); } catch { return 'errore'; } });
  testo.scrivi('7');
  assert.deepEqual(visti, ['errore', 7]);
});

test('4. più scritture, un solo risveglio', () => {
  const muto = segnale(false);
  const passi = segnale('x-x-');
  const { visti } = annota(() => `${muto.leggi()} ${passi.leggi()}`);
  const esito = raggruppa(() => {
    muto.scrivi(true);
    raggruppa(() => passi.scrivi('xx--'));
    assert.equal(visti.length, 1, 'il gruppo interno non scarica');
    passi.scrivi('----');
    return 'fatto';
  });
  assert.equal(esito, 'fatto');
  assert.deepEqual(visti, ['false x-x-', 'true ----']);
});

test('4. dentro il gruppo un derivato è già aggiornato', () => {
  const bpm = segnale(120);
  const doppio = derivato(() => bpm.leggi() * 2);
  const { visti } = annota(doppio.leggi);
  raggruppa(() => {
    bpm.scrivi(100);
    assert.equal(doppio.leggi(), 200);
    assert.deepEqual(visti, [240]);
  });
  assert.deepEqual(visti, [240, 200]);
});

test('4. un errore nel gruppo si propaga e non blocca il seguito', () => {
  const s = segnale(0);
  const { visti } = annota(s.leggi);
  assert.throws(() => raggruppa(() => { s.scrivi(1); throw new Error('ahi'); }), /ahi/);
  s.scrivi(2);
  assert.deepEqual(visti, [0, 1, 2]);
});

test('4. diamante: una esecuzione, mai valori di epoche diverse', () => {
  const corrente = segnale(1);
  let calcoli = 0;
  const doppio = derivato(() => { calcoli += 1; return corrente.leggi() * 2; });
  const triplo = derivato(() => corrente.leggi() * 3);
  const somma = derivato(() => doppio.leggi() + triplo.leggi());
  // Legge il segnale, i due rami e il loro incontro: profondità diverse, stessa epoca.
  const { visti } = annota(() => [corrente.leggi(), doppio.leggi(), triplo.leggi(), somma.leggi()]);
  corrente.scrivi(2);
  corrente.scrivi(3);
  assert.deepEqual(visti, [[1, 2, 3, 5], [2, 4, 6, 10], [3, 6, 9, 15]]);
  assert.equal(calcoli, 3, 'ogni derivato una volta per scrittura');
});

test('2. un effetto che si ferma da solo non si iscrive più e fa la sua pulizia', () => {
  const s = segnale(0);
  const t = segnale(0);
  const visti = [];
  const ferma = effetto(() => {
    if (s.leggi() === 1) ferma();
    t.leggi();
    visti.push('corpo');
    return () => visti.push('pulizia');
  });
  s.scrivi(1);
  assert.deepEqual(visti, ['corpo', 'pulizia', 'corpo', 'pulizia']);
  t.scrivi(1);
  s.scrivi(2);
  assert.equal(visti.length, 4);
});

test('2. un effetto fermato dalla propria pulizia non riesegue il corpo', () => {
  const s = segnale(0);
  let corpi = 0;
  const ferma = effetto(() => {
    s.leggi();
    corpi += 1;
    return () => ferma();
  });
  s.scrivi(1);
  s.scrivi(2);
  assert.equal(corpi, 1);
});
