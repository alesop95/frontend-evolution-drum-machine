/* Laboratorio 27 - soluzione */

export class StatoPassi extends EventTarget {
  #passi;
  #bpm = 120;

  constructor(n = 16) {
    super();
    this.#passi = Array(n).fill(false);
  }

  get passi() { return [...this.#passi]; }
  get bpm() { return this.#bpm; }

  set bpm(valore) {
    if (valore === this.#bpm) return;
    this.#bpm = valore;
    this.#annuncia({ bpm: valore });
  }

  inverti(i) {
    if (!Object.hasOwn(this.#passi, i)) throw new RangeError(`passo inesistente: ${i}`);
    const acceso = !this.#passi[i];
    this.#passi[i] = acceso;
    this.#annuncia({ passo: i, acceso });
    return acceso;
  }

  #annuncia(detail) {
    this.dispatchEvent(new CustomEvent('cambio', { detail }));
  }
}

export class Vista {
  #parti;
  #collegamento = null;

  constructor(parti) {
    this.#parti = parti;
  }

  collega() {
    if (this.#collegamento) return;
    // Un controllore per ogni collegamento: con un segnale già scattato addEventListener non registra nulla.
    this.#collegamento = new AbortController();
    const { signal } = this.#collegamento;
    const { stato, bottone, documento, disegna } = this.#parti;
    stato.addEventListener('cambio', () => disegna(), { signal });
    bottone.addEventListener('click', () => stato.inverti(0), { signal });
    documento.addEventListener('keydown', (evento) => {
      if (evento.key === 'm') stato.inverti(1);
    }, { signal });
    disegna();
  }

  scollega() {
    this.#collegamento?.abort();
    this.#collegamento = null;
  }
}

export const PASSI = 16;

export function pianifica(cursore, { adesso, finestra, bpm }) {
  const durata = 60 / bpm;
  const orizzonte = Math.max(cursore.fino, adesso + finestra);
  let { passo, tempo } = cursore;

  // Il passo resta dopo `fino`: non si ripete ciò che è stato consegnato e non si perde ciò che manca.
  if (bpm !== cursore.bpm) tempo = cursore.fino + (tempo - cursore.fino) * (cursore.bpm / bpm);

  if (tempo < adesso) {
    const persi = Math.ceil((adesso - tempo) / durata);
    passo = (passo + persi) % PASSI;
    tempo += persi * durata;
  }

  const colpi = [];
  while (tempo < orizzonte) {
    colpi.push({ passo, tempo });
    passo = (passo + 1) % PASSI;
    tempo += durata;
  }
  return { colpi, cursore: { passo, tempo, bpm, fino: orizzonte } };
}
