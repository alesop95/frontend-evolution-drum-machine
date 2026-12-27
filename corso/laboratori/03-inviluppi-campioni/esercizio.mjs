/*
  Laboratorio 03 - Che cosa calcola un AudioParam, e come nasce un campione.

  Un'automazione è una lista di eventi ordinata per tempo, nel formato
    { tipo: 'imposta',      valore, tempo }   come setValueAtTime
    { tipo: 'lineare',      valore, tempo }   come linearRampToValueAtTime
    { tipo: 'esponenziale', valore, tempo }   come exponentialRampToValueAtTime
  Il primo evento è sempre 'imposta'. I tempi sono in secondi.
*/

/**
 * Esercizio 1. Valore al tempo t (t0 <= t <= t1, t0 < t1) di una rampa lineare
 * che va da v0 al tempo t0 a v1 al tempo t1.
 */
export function rampaLineare(v0, t0, v1, t1, t) {
  // DA COMPLETARE
  return NaN;
}

/**
 * Esercizio 2. Lo stesso per la rampa esponenziale: v0 * (v1 / v0) ^ frazione.
 * - Se v1 è 0 lancia un RangeError, come fa il metodo vero.
 * - Se v0 è 0, oppure v0 e v1 hanno segno opposto, il valore resta v0 fino a t1
 *   e in t1 salta a v1: è ciò che prescrive la specifica.
 */
export function rampaEsponenziale(v0, t0, v1, t1, t) {
  // DA COMPLETARE
  return NaN;
}

/**
 * Esercizio 3. Valore di un'automazione al tempo t.
 * - Prima del primo evento vale `iniziale`.
 * - Fra un evento e una rampa successiva vale la rampa, che parte dal valore e
 *   dal tempo dell'evento precedente.
 * - Fra un evento e un 'imposta' successivo il valore resta fermo.
 * - Dopo l'ultimo evento resta l'ultimo valore.
 * - Se più eventi hanno lo stesso tempo, in quell'istante vale l'ultimo della lista.
 */
export function valoreAutomazione(eventi, t, iniziale = 1) {
  // DA COMPLETARE
  return NaN;
}

/**
 * Esercizio 4. Genera `durata` secondi di una sinusoide con frequenza e guadagno
 * automatizzati, in un Float32Array di Math.round(durata * sampleRate) campioni.
 * Il campione n sta al tempo n / sampleRate e vale sin(fase) * guadagno.
 * La fase parte da 0 e, dopo ogni campione, avanza di 2 * PI * frequenza / sampleRate.
 */
export function generaOscillatore({ frequenza, guadagno, durata, sampleRate }) {
  // DA COMPLETARE
  return new Float32Array(0);
}
