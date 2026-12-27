import type { Brano, Voce } from '../dominio/tipi.ts';
import { pianifica, type Cursore } from './pianificatore.ts';
import { SINTESI } from './sintesi.ts';

/* Ogni quanto il timer si sveglia e quanto lontano pianifica. Il margine fra i due assorbe i ritardi. */
export const INTERVALLO_MS = 25;
export const ANTICIPO_S = 0.12;
const PARTENZA_S = 0.05;

export interface Istantanea {
  readonly inRiproduzione: boolean;
  /* Passo che si sente adesso, -1 da fermo. */
  readonly passo: number;
}

const FERMO: Istantanea = { inRiproduzione: false, passo: -1 };

/*
 * Il motore vive fuori da React e ne resta all'oscuro. Espone la coppia iscrivi/istantanea che
 * useSyncExternalStore richiede: l'istantanea è un oggetto immutabile, sostituito solo se cambia.
 */
export class MotoreAudio {
  #creaContesto: () => AudioContext;
  #ctx: AudioContext | null = null;
  #uscita: GainNode | null = null;
  #compressore: DynamicsCompressorNode | null = null;
  #analizzatore: AnalyserNode | null = null;
  #brano: Brano;
  #cursore: Cursore = { passo: 0, tempo: 0 };
  #timer: ReturnType<typeof setInterval> | null = null;
  #fotogramma = 0;
  #inAttesa: { passo: number; tempo: number }[] = [];
  #istantanea: Istantanea = FERMO;
  #ascoltatori = new Set<() => void>();

  constructor(brano: Brano, creaContesto: () => AudioContext = () => new AudioContext()) {
    this.#brano = brano;
    this.#creaContesto = creaContesto;
  }

  /* Proprietà freccia: l'identità è stabile e `this` resta legato quando React le chiama da sole. */
  iscrivi = (ascoltatore: () => void): (() => void) => {
    this.#ascoltatori.add(ascoltatore);
    return () => this.#ascoltatori.delete(ascoltatore);
  };

  istantanea = (): Istantanea => this.#istantanea;

  get analizzatore(): AnalyserNode | null {
    return this.#analizzatore;
  }

  /* Il brano nuovo vale dal prossimo passo pianificato: quelli già programmati suonano com'erano. */
  aggiorna(brano: Brano): void {
    this.#brano = brano;
  }

  /* Va chiamato da un gesto dell'utente: è la condizione della politica di autoplay. */
  async avvia(): Promise<void> {
    if (this.#istantanea.inRiproduzione) return;
    this.#pubblica({ inRiproduzione: true, passo: -1 });
    try {
      const { ctx } = this.#prepara();
      if (ctx.state !== 'running') await ctx.resume();
      // Durante l'attesa l'utente può aver già premuto Ferma, o Ferma e di nuovo Avvia.
      if (!this.#istantanea.inRiproduzione || this.#timer !== null) return;

      this.#cursore = { passo: 0, tempo: ctx.currentTime + PARTENZA_S };
      this.#timer = setInterval(this.#sveglia, INTERVALLO_MS);
      this.#sveglia();
      this.#fotogramma = requestAnimationFrame(this.#segui);
    } catch (errore) {
      this.ferma();
      throw errore;
    }
  }

  ferma = (): void => {
    if (this.#timer !== null) clearInterval(this.#timer);
    this.#timer = null;
    cancelAnimationFrame(this.#fotogramma);
    this.#inAttesa = [];
    // I colpi già consegnati al contesto suonerebbero ancora: si abbassa in fretta la loro uscita e la
    // si sostituisce. Riaprire la stessa, con Avvia o con un ascolto, li farebbe sentire in ritardo.
    if (this.#ctx && this.#uscita && this.#compressore) {
      this.#uscita.gain.setTargetAtTime(0, this.#ctx.currentTime, 0.01);
      this.#uscita = this.#ctx.createGain();
      this.#uscita.connect(this.#compressore);
    }
    this.#pubblica(FERMO);
  };

  /* Ascolto singolo, quando si accende un passo. L'uscita si legge dopo l'attesa: Ferma la sostituisce. */
  async prova(voce: Voce, guadagno: number): Promise<void> {
    const { ctx } = this.#prepara();
    if (ctx.state !== 'running') await ctx.resume();
    SINTESI[voce](ctx, this.#prepara().uscita, ctx.currentTime, guadagno);
  }

  #prepara(): { ctx: AudioContext; uscita: GainNode } {
    if (this.#ctx && this.#uscita) return { ctx: this.#ctx, uscita: this.#uscita };
    const ctx = this.#creaContesto();
    const uscita = ctx.createGain();
    // Sei voci sommate superano facilmente 1. Il compressore riduce i picchi ma non è un limitatore:
    // con tutte le voci accentate a volume pieno l'uscita può ancora distorcere.
    const compressore = ctx.createDynamicsCompressor();
    const analizzatore = ctx.createAnalyser();
    analizzatore.fftSize = 1024;
    uscita.connect(compressore).connect(analizzatore).connect(ctx.destination);
    this.#ctx = ctx;
    this.#uscita = uscita;
    this.#compressore = compressore;
    this.#analizzatore = analizzatore;
    return { ctx, uscita };
  }

  #sveglia = (): void => {
    if (!this.#ctx || !this.#uscita) return;
    const adesso = this.#ctx.currentTime;
    const esito = pianifica(this.#brano, this.#cursore, adesso, adesso + ANTICIPO_S);
    this.#cursore = esito.cursore;
    for (const { passo, tempo, colpi } of esito.passi) {
      this.#inAttesa.push({ passo, tempo });
      for (const colpo of colpi) SINTESI[colpo.voce](this.#ctx, this.#uscita, colpo.tempo, colpo.guadagno);
    }
  };

  /* L'occhio segue l'orecchio: il passo si accende quando il clock audio lo raggiunge. */
  #segui = (): void => {
    if (!this.#ctx) return;
    const udibile = this.#ctx.currentTime - (this.#ctx.outputLatency || 0);
    let passo = this.#istantanea.passo;
    // Al ritorno da una scheda in secondo piano i passi arretrati sono migliaia: si tolgono in blocco.
    let raggiunti = 0;
    for (const attesa of this.#inAttesa) {
      if (attesa.tempo > udibile) break;
      passo = attesa.passo;
      raggiunti++;
    }
    this.#inAttesa.splice(0, raggiunti);
    if (passo !== this.#istantanea.passo) this.#pubblica({ inRiproduzione: true, passo });
    this.#fotogramma = requestAnimationFrame(this.#segui);
  };

  #pubblica(nuova: Istantanea): void {
    if (nuova.inRiproduzione === this.#istantanea.inRiproduzione && nuova.passo === this.#istantanea.passo) return;
    this.#istantanea = nuova;
    for (const ascoltatore of this.#ascoltatori) ascoltatore();
  }
}
