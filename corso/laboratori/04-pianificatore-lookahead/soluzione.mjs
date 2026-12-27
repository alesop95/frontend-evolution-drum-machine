/* Laboratorio 04 - soluzione */

export function durataSedicesimo(bpm) {
  return 60 / bpm / 4;
}

export function tempoDelloStep({ origine, bpm, swing }, k) {
  const d = durataSedicesimo(bpm);
  // Un dispari dritto sta a metà coppia (0.5); con swing sta a `swing` della coppia.
  const ritardo = k % 2 === 1 ? (2 * swing - 1) * d : 0;
  return origine + k * d + ritardo;
}

export function pianifica(stato, da, a) {
  const { origine, bpm, passi } = stato;
  // La divisione serve solo a trovare da dove cominciare a guardare. Lo step prima è
  // una precauzione: anche senza, nessun evento si perde, perché lo swing ritarda un
  // dispari di mezzo step al massimo. Chi sta dentro lo decide solo il confronto fra
  // il tempo calcolato e gli estremi.
  let k = Math.max(0, Math.floor((da - origine) / durataSedicesimo(bpm)) - 1);
  const eventi = [];
  for (let tempo = tempoDelloStep(stato, k); tempo < a; tempo = tempoDelloStep(stato, ++k)) {
    const casella = k % passi.length;
    if (tempo >= da && passi[casella]) eventi.push({ step: k, casella, tempo });
  }
  return eventi;
}

export function cambiaTempo(stato, orizzonte, bpm) {
  // Le distanze dall'orizzonte si scalano tutte dello stesso fattore: ciò che era
  // dopo resta dopo, ciò che era prima resta prima.
  const nuovo = { ...stato, origine: orizzonte - (orizzonte - stato.origine) * (stato.bpm / bpm), bpm };
  // Con i decimali finiti non basta: uno step a un'inezia dall'orizzonte, ricalcolato, può passare
  // dall'altra parte, e pianifica lo perderebbe o lo ripeterebbe. Si cerca il primo step non ancora
  // consegnato e, se lui o quello prima hanno cambiato lato, si sposta l'origine di quell'inezia.
  let k = Math.max(0, Math.floor((orizzonte - stato.origine) / durataSedicesimo(stato.bpm)) - 1);
  while (tempoDelloStep(stato, k) < orizzonte) k += 1;
  for (let passo = Number.EPSILON; tempoDelloStep(nuovo, k) < orizzonte; passo *= 2) {
    nuovo.origine += passo;
  }
  for (let passo = Number.EPSILON; k > 0 && tempoDelloStep(nuovo, k - 1) >= orizzonte; passo *= 2) {
    nuovo.origine -= passo;
  }
  return nuovo;
}
