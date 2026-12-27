/* Laboratorio 03 - soluzione */

export function rampaLineare(v0, t0, v1, t1, t) {
  return v0 + (v1 - v0) * ((t - t0) / (t1 - t0));
}

export function rampaEsponenziale(v0, t0, v1, t1, t) {
  if (v1 === 0) throw new RangeError('una rampa esponenziale non può arrivare a zero');
  if (v0 === 0 || Math.sign(v0) !== Math.sign(v1)) return t < t1 ? v0 : v1;
  return v0 * (v1 / v0) ** ((t - t0) / (t1 - t0));
}

export function valoreAutomazione(eventi, t, iniziale = 1) {
  if (eventi.length === 0 || t < eventi[0].tempo) return iniziale;
  // Indice dell'ultimo evento già avvenuto: con due eventi allo stesso tempo
  // vale il secondo, quindi si avanza anche a parità.
  let i = 0;
  while (i + 1 < eventi.length && eventi[i + 1].tempo <= t) i += 1;
  const da = eventi[i];
  const a = eventi[i + 1];
  if (a?.tipo === 'lineare') return rampaLineare(da.valore, da.tempo, a.valore, a.tempo, t);
  if (a?.tipo === 'esponenziale') return rampaEsponenziale(da.valore, da.tempo, a.valore, a.tempo, t);
  return da.valore;
}

export function generaOscillatore({ frequenza, guadagno, durata, sampleRate }) {
  const campioni = new Float32Array(Math.round(durata * sampleRate));
  let fase = 0;
  for (let n = 0; n < campioni.length; n++) {
    const t = n / sampleRate;
    campioni[n] = Math.sin(fase) * valoreAutomazione(guadagno, t);
    // La fase è la somma delle frequenze istantanee, non frequenza(t) * t.
    fase += (2 * Math.PI * valoreAutomazione(frequenza, t)) / sampleRate;
  }
  return campioni;
}
