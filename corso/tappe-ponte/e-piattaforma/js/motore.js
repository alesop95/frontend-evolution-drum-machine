// @ts-check
import { pianifica } from '#macchina/pianificatore.js';
import { suona } from '#macchina/sintesi.js';

/** @import { Colpo, Cursore } from '#macchina/pianificatore.js' */
/** @import { StatoMacchina } from '#macchina/stato.js' */

// Il timer si sveglia spesso e guarda avanti: il margine fra i due numeri assorbe i ritardi della pagina.
const INTERVALLO_MS = 25;
const FINESTRA_S = 0.12;
const PARTENZA_S = 0.05;

/** Traduce lo stato in suono e riporta nello stato il passo che si sente. */
export class MotoreAudio {
  #stato;
  /** @type {AudioContext | null} */ #ctx = null;
  /** @type {GainNode | null} */ #uscita = null;
  /** @type {AnalyserNode | null} */ #analizzatore = null;
  /** @type {Cursore} */ #cursore = { passo: 0, tempo: 0, bpm: 120, fino: 0 };
  /** @type {Colpo[]} */ #inAttesa = [];
  /** @type {ReturnType<typeof setInterval> | undefined} */ #timer;
  #fotogramma = 0;

  /** @param {StatoMacchina} stato @param {AbortSignal} segnale quando scatta, il motore si spegne */
  constructor(stato, segnale) {
    this.#stato = stato;
    segnale.addEventListener('abort', () => this.#spegni(), { once: true });
  }

  get analizzatore() { return this.#analizzatore; }

  /** Va chiamato da un gesto dell'utente: è la condizione della politica di autoplay. */
  async avvia() {
    const { ctx } = this.#prepara();
    this.#stato.avvia();
    await ctx.resume();
    // Durante l'attesa si può aver premuto STOP, STOP e PLAY, o tolto l'elemento dalla pagina.
    if (!this.#stato.inRiproduzione || this.#timer !== undefined || ctx !== this.#ctx) return;

    const adesso = ctx.currentTime;
    this.#cursore = { passo: 0, tempo: adesso + PARTENZA_S, bpm: this.#stato.bpm, fino: adesso };
    this.#timer = setInterval(this.#sveglia, INTERVALLO_MS);
    this.#sveglia();
    this.#fotogramma = requestAnimationFrame(this.#segui);
  }

  ferma() {
    clearInterval(this.#timer);
    this.#timer = undefined;
    cancelAnimationFrame(this.#fotogramma);
    this.#inAttesa = [];
    this.zittisci();
    this.#stato.ferma();
  }

  /** I colpi già consegnati suonerebbero ancora: si abbassa la loro uscita e la si sostituisce. */
  zittisci() {
    if (!this.#ctx || !this.#uscita || !this.#analizzatore) return;
    this.#uscita.gain.setTargetAtTime(0, this.#ctx.currentTime, 0.01);
    this.#uscita = this.#ctx.createGain();
    this.#uscita.connect(this.#analizzatore);
  }

  /** Crea o risveglia il contesto audio, come fa ogni gesto nella tappa 0. */
  async risveglia() {
    await this.#prepara().ctx.resume();
  }

  /** Ascolto singolo, quando si accende un passo. @param {number} passo */
  async prova(passo) {
    const { ctx } = this.#prepara();
    await ctx.resume();
    if (this.#uscita) suona(passo, ctx, this.#uscita, ctx.currentTime);
  }

  #prepara() {
    if (this.#ctx) return { ctx: this.#ctx };
    const ctx = new AudioContext();
    this.#ctx = ctx;
    this.#uscita = ctx.createGain();
    this.#analizzatore = new AnalyserNode(ctx, { fftSize: 1024 });
    this.#uscita.connect(this.#analizzatore).connect(ctx.destination);
    this.#stato.segnalaAudio(true);
    return { ctx };
  }

  #spegni() {
    if (this.#stato.inRiproduzione) this.ferma();
    if (!this.#ctx) return;
    this.#ctx.close();
    this.#ctx = this.#uscita = this.#analizzatore = null;
    this.#stato.segnalaAudio(false);
  }

  #sveglia = () => {
    if (!this.#ctx || !this.#uscita) return;
    const { bpm, muto, passi } = this.#stato;
    const esito = pianifica(this.#cursore, { adesso: this.#ctx.currentTime, finestra: FINESTRA_S, bpm });
    this.#cursore = esito.cursore;
    for (const colpo of esito.colpi) {
      this.#inAttesa.push(colpo);
      // Spegnere un passo già consegnato vale dal giro dopo: l'anticipo è al massimo FINESTRA_S.
      if (!muto && passi[colpo.passo]) suona(colpo.passo, this.#ctx, this.#uscita, colpo.tempo);
    }
  };

  /** L'occhio segue l'orecchio: il passo si accende quando l'orologio audio lo raggiunge. */
  #segui = () => {
    if (!this.#ctx) return;
    const udibile = this.#ctx.currentTime - (this.#ctx.outputLatency || 0);
    const raggiunti = this.#inAttesa.filter((c) => c.tempo <= udibile);
    this.#inAttesa = this.#inAttesa.slice(raggiunti.length);
    const ultimo = raggiunti.at(-1);
    if (ultimo) this.#stato.raggiungi(ultimo.passo);
    this.#fotogramma = requestAnimationFrame(this.#segui);
  };
}
