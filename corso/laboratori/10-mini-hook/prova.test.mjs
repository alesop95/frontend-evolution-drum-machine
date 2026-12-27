import { test } from 'node:test';
import assert from 'node:assert/strict';

const { dipendenzeCambiate, creaIstanza } =
  await import(process.env.SOLUZIONE ? './soluzione.mjs' : './esercizio.mjs');

test('A: confronto delle dipendenze', () => {
  assert.equal(dipendenzeCambiate(undefined, []), true);
  assert.equal(dipendenzeCambiate([1], undefined), true);
  assert.equal(dipendenzeCambiate([], []), false);
  assert.equal(dipendenzeCambiate([NaN, 'a'], [NaN, 'a']), false);
  assert.equal(dipendenzeCambiate([{}], [{}]), true);
});

test('A: lo stato è una fotografia, tre imposta(n + 1) sommano uno', () => {
  let imposta;
  const istanza = creaIstanza((_, { useState }) => {
    const [n, set] = useState(0);
    imposta = () => { set(n + 1); set(n + 1); set(n + 1); };
    return n;
  });
  assert.equal(istanza.render(), 0);
  imposta();
  assert.equal(istanza.flush(), 1);
});

test('A: tre aggiornatori sommano tre e imposta è stabile', () => {
  const viste = new Set();
  const istanza = creaIstanza((_, { useState }) => {
    const [n, set] = useState(() => 10);
    viste.add(set);
    return n;
  });
  istanza.render();
  const [set] = viste;
  for (let i = 0; i < 3; i++) set((n) => n + 1);
  assert.equal(istanza.flush(), 13);
  assert.equal(viste.size, 1);
});

test('A: due istanze non condividono lo stato', () => {
  const setter = [];
  const Contatore = (_, { useState }) => {
    const [n, set] = useState(0);
    setter.push(set);
    return n;
  };
  const a = creaIstanza(Contatore);
  const b = creaIstanza(Contatore);
  a.render();
  b.render();
  setter[0](5);
  assert.equal(a.flush(), 5);
  assert.equal(b.flush(), 0);
});

test('A: un ref persiste e non provoca render', () => {
  let render = 0;
  let ref;
  const istanza = creaIstanza((_, { useRef }) => {
    render++;
    ref = useRef(0);
    return ref.current;
  });
  istanza.render();
  const primo = ref;
  ref.current = 9;
  istanza.flush();
  assert.equal(render, 1);
  assert.equal(istanza.render(), 9);
  assert.equal(ref, primo);
});

test('A: effetti dopo il render, solo se cambia una dipendenza, pulizia prima', () => {
  const diario = [];
  const istanza = creaIstanza(({ bpm }, { useEffect }) => {
    useEffect(() => {
      diario.push(`avvia ${bpm}`);
      return () => diario.push(`ferma ${bpm}`);
    }, [bpm]);
    diario.push(`render ${bpm}`);
  });
  istanza.render({ bpm: 120 });
  istanza.render({ bpm: 120 });
  istanza.render({ bpm: 90 });
  istanza.smonta();
  istanza.smonta();
  assert.deepEqual(diario, [
    'render 120', 'avvia 120', 'render 120', 'render 90', 'ferma 120', 'avvia 90', 'ferma 90',
  ]);
});

test('A: tutte le pulizie precedono tutte le preparazioni', () => {
  const diario = [];
  const istanza = creaIstanza((_, { useEffect }) => {
    for (const nome of ['a', 'b']) useEffect(() => { diario.push(`+${nome}`); return () => diario.push(`-${nome}`); });
  });
  istanza.render();
  istanza.render();
  assert.deepEqual(diario, ['+a', '+b', '-a', '-b', '+a', '+b']);
});

test('A: chiusura stantia, con [] il timer vede il primo render e il ref l\'ultimo', () => {
  let tick;
  const istanza = creaIstanza(({ muto }, { useEffect, useRef }) => {
    const ultimo = useRef(muto);
    useEffect(() => { ultimo.current = muto; });
    useEffect(() => { tick = () => [muto, ultimo.current]; }, []);
  });
  istanza.render({ muto: false });
  istanza.render({ muto: true });
  assert.deepEqual(tick(), [false, true]);
});

test('A: modo severo, un effetto collaterale nell\'aggiornatore scatta due volte', () => {
  let suoni = 0;
  let avanza;
  const istanza = creaIstanza((_, { useState }) => {
    const [passo, set] = useState(-1);
    avanza = () => set((p) => { suoni++; return (p + 1) % 16; });
    return passo;
  }, { severo: true });
  istanza.render();
  avanza();
  assert.equal(istanza.flush(), 0);
  assert.equal(suoni, 2);
});

test('A: hook in un ramo condizionale, errore', () => {
  const istanza = creaIstanza(({ extra }, { useState, useRef }) => {
    useState(0);
    if (extra) useRef(0);
  });
  istanza.render({ extra: false });
  assert.throws(() => istanza.render({ extra: true }), /più hook/);
});

test('B: useMemo ricalcola solo se cambia una dipendenza', () => {
  let calcoli = 0;
  const istanza = creaIstanza(({ bpm }, { useMemo }) => useMemo(() => { calcoli++; return 60000 / bpm; }, [bpm]));
  assert.equal(istanza.render({ bpm: 120, altro: 1 }), 500);
  assert.equal(istanza.render({ bpm: 120, altro: 2 }), 500);
  assert.equal(calcoli, 1);
  assert.equal(istanza.render({ bpm: 60 }), 1000);
  assert.equal(calcoli, 2);
});

test('B: una funzione memorizzata mantiene stabile un effetto', () => {
  let avvii = 0;
  const istanza = creaIstanza(({ bpm }, { useMemo, useEffect }) => {
    const battito = useMemo(() => () => 60000 / bpm, [bpm]);
    useEffect(() => { avvii++; }, [battito]);
  });
  istanza.render({ bpm: 120 });
  istanza.render({ bpm: 120 });
  assert.equal(avvii, 1);
  istanza.render({ bpm: 90 });
  assert.equal(avvii, 2);
});
