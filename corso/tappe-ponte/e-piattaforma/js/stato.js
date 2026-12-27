// @ts-check
import { PASSI } from '#macchina/pianificatore.js';

export const BPM_MIN = 60;
export const BPM_MAX = 200;
const INVITO = 'Click PLAY to start';
const AUDIO_ATTIVO = 'Web Audio API active';
const MOTIVO = [0, 2, 4, 6, 8, 10, 12, 14];

/**
 * Il modello: non conosce né il DOM né l'audio. Ogni modifica passa da un metodo, che annuncia
 * "cambio" a cose fatte: chi ascolta rilegge lo stato e lo trova già coerente.
 */
export class StatoMacchina extends EventTarget {
  #passi = Array.from({ length: PASSI }, (_, i) => MOTIVO.includes(i));
  #copia = Array(PASSI).fill(false);
  #muto = false;
  #bpm = 120;
  #inRiproduzione = false;
  #passo = 0;
  #audioAttivo = false;
  #messaggio = INVITO;

  /** Una copia: il campo è privato, ma l'array a cui punta uscirebbe modificabile. */
  get passi() { return [...this.#passi]; }
  get muto() { return this.#muto; }
  get bpm() { return this.#bpm; }
  get inRiproduzione() { return this.#inRiproduzione; }
  /** Passo che si sente adesso, -1 da fermo dopo la prima riproduzione. */
  get passo() { return this.#passo; }
  get audioAttivo() { return this.#audioAttivo; }
  get messaggio() { return this.#messaggio; }

  /** @param {number} i @returns {boolean} se il passo ora è acceso */
  inverti(i) {
    if (!(i in this.#passi)) throw new RangeError(`passo inesistente: ${i}`);
    this.#passi[i] = !this.#passi[i];
    this.#annuncia();
    return this.#passi[i];
  }

  /** Come nella tappa 0: il muto mette da parte i passi, e al ritorno ripristina quelli. */
  invertiMuto() {
    [this.#passi, this.#copia] = this.#muto
      ? [this.#copia, Array(PASSI).fill(false)]
      : [Array(PASSI).fill(false), this.#passi];
    this.#muto = !this.#muto;
    this.#annuncia();
  }

  /** @param {number} bpm */
  impostaBpm(bpm) {
    if (!Number.isFinite(bpm)) throw new RangeError(`tempo non valido: ${bpm}`);
    this.#bpm = Math.min(BPM_MAX, Math.max(BPM_MIN, bpm));
    if (this.#inRiproduzione) this.#messaggio = this.#inEsecuzione();
    this.#annuncia();
  }

  avvia() {
    this.#inRiproduzione = true;
    this.#passo = -1;
    this.#messaggio = this.#inEsecuzione();
    this.#annuncia();
  }

  ferma() {
    this.#inRiproduzione = false;
    this.#passo = -1;
    this.#messaggio = 'Stopped';
    this.#annuncia();
  }

  /** @param {number} passo */
  raggiungi(passo) {
    if (!this.#inRiproduzione || passo === this.#passo) return;
    this.#passo = passo;
    this.#annuncia();
  }

  /** @param {boolean} attivo */
  segnalaAudio(attivo) {
    this.#audioAttivo = attivo;
    if (attivo) this.#messaggio = AUDIO_ATTIVO;
    else if (this.#messaggio === AUDIO_ATTIVO) this.#messaggio = INVITO;
    this.#annuncia();
  }

  #inEsecuzione() { return `Playing at ${this.#bpm} BPM`; }
  #annuncia() { this.dispatchEvent(new Event('cambio')); }
}
