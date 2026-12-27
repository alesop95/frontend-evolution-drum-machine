/* Laboratorio 16 - soluzione */

const limita = (valore, min, max) => Math.min(max, Math.max(min, valore));

export function luminanza(colore) {
  let cifre = colore.slice(1);
  if (cifre.length === 3) cifre = [...cifre].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(cifre.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrasto(a, b) {
  const [scuro, chiaro] = [luminanza(a), luminanza(b)].sort((x, y) => x - y);
  return (chiaro + 0.05) / (scuro + 0.05);
}

export function insufficienti(coppie) {
  return coppie.flatMap(({ nome, primo, sfondo, soglia }) => {
    const rapporto = contrasto(primo, sfondo);
    return rapporto >= soglia ? [] : [{ nome, rapporto: Math.floor(rapporto * 100) / 100, soglia }];
  });
}

export function sposta({ riga, passo }, { key, ctrlKey = false }, { righe, passi }) {
  const meta = ctrlKey
    ? { Home: [0, 0], End: [righe - 1, passi - 1] }[key]
    : {
        ArrowRight: [riga, passo + 1],
        ArrowLeft: [riga, passo - 1],
        ArrowDown: [riga + 1, passo],
        ArrowUp: [riga - 1, passo],
        Home: [riga, 0],
        End: [riga, passi - 1],
      }[key];
  if (!meta) return null;
  return { riga: limita(meta[0], 0, righe - 1), passo: limita(meta[1], 0, passi - 1) };
}

export function indiciDiTab({ riga, passo }, { righe, passi }) {
  const r = limita(riga, 0, righe - 1);
  const p = limita(passo, 0, passi - 1);
  return Array.from({ length: righe }, (_, i) =>
    Array.from({ length: passi }, (_, j) => (i === r && j === p ? 0 : -1)));
}
