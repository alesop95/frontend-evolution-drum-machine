import { PASSI, type Brano, type Voce } from '../dominio/tipi.ts';
import { durataPasso, pianifica, type Cursore, type PassoPianificato } from './pianificatore.ts';
import type { Comando, Partenza } from './processore.ts';
import { quantizza, type Posto, type Riferimento } from './quantizza.ts';
// ?worker&url: Vite compila il TypeScript e ne fa un file a parte anche nella build. Con new URL('./processore.ts',
// import.meta.url) in sviluppo funziona, ma nella build arriverebbe al browser il sorgente non compilato.
import INDIRIZZO_PROCESSORE from './processore.ts?worker&url';
import { SINTESI } from './sintesi.ts';

/* Ogni quanto il timer si sveglia e quanto lontano pianifica. Il margine fra i due assorbe i ritardi. */
export const INTERVALLO_MS = 25;
export const ANTICIPO_S = 0.12;
const PARTENZA_S = 0.05;

/* Un passo già annunciato, col brano di quel momento: tempo e swing possono essere cambiati dopo. */
interface Annunciato extends Riferimento {
  readonly brano: Brano;
}

export interface Istantanea {
  readonly inRiproduzione: boolean;
  /* Posizione nella sequenza e passo che si sentono adesso, -1 da fermo. */
  readonly posizione: number;
  readonly passo: number;
}

const FERMO: Istantanea = { inRiproduzione: false, posizione: -1, passo: -1 };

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
  #cursore: Cursore = { posizione: 0, passo: 0, tempo: 0 };
  /* Chi scandisce il tempo: il nodo sul thread audio oppure, dove manca, il timer. Mai entrambi. */
  #nodo: AudioWorkletNode | null = null;
  #timer: ReturnType<typeof setInterval> | null = null;
  #processore: Promise<boolean> | null = null;
  #fotogramma = 0;
  #inAttesa: Riferimento[] = [];
  /* Quando suona il primo passo, e gli ultimi annunciati: è fra questi che passoVicino cerca. */
  #inizio = 0;
  #annunciati: Annunciato[] = [];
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
    this.#comanda(brano);
  }

  /* Va chiamato da un gesto dell'utente: è la condizione della politica di autoplay. */
  async avvia(): Promise<void> {
    if (this.#istantanea.inRiproduzione) return;
    this.#pubblica({ ...FERMO, inRiproduzione: true });
    try {
      const { ctx } = this.#prepara();
      // Il caricamento parte prima di resume e si aspetta dopo: così resume resta dentro il gesto.
      const caricamento = this.#caricaProcessore(ctx);
      if (ctx.state !== 'running') await ctx.resume();
      const conProcessore = await caricamento;
      // Durante l'attesa l'utente può aver già premuto Ferma, o Ferma e di nuovo Avvia.
      if (!this.#istantanea.inRiproduzione || this.#timer !== null || this.#nodo !== null) return;

      this.#inizio = ctx.currentTime + PARTENZA_S;
      this.#cursore = { posizione: 0, passo: 0, tempo: this.#inizio };
      if (conProcessore) this.#avviaProcessore();
      else {
        this.#timer = setInterval(this.#sveglia, INTERVALLO_MS);
        this.#sveglia();
      }
      this.#fotogramma = requestAnimationFrame(this.#segui);
    } catch (errore) {
      this.ferma();
      throw errore;
    }
  }

  ferma = (): void => {
    if (this.#timer !== null) clearInterval(this.#timer);
    this.#timer = null;
    if (this.#nodo) this.#nodo.port.onmessage = null;
    this.#comanda('ferma');
    this.#nodo = null;
    cancelAnimationFrame(this.#fotogramma);
    this.#inAttesa = [];
    this.#annunciati = [];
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

  /*
   * Il passo più vicino a un istante di performance.now(), quello che un evento porta in timeStamp. Conta ciò
   * che si sentiva allora, non ciò che si calcolava. null da fermo, o prima che il primo passo sia arrivato.
   */
  passoVicino(istante: number): Posto | null {
    if (!this.#ctx) return null;
    const udito = this.#uditoA(this.#ctx, istante);
    if (udito < this.#inizio - durataPasso(this.#brano.bpm) / 2) return null;
    const i = Math.max(0, this.#annunciati.findLastIndex((a) => a.tempo <= udito));
    const prima = this.#annunciati[i];
    if (!prima) return null;
    const dopo = this.#annunciati[i + 1];
    // Fra due passi vicini valgono i loro istanti veri. Oltre l'ultimo, o dove se ne sono saltati, si prolunga la griglia.
    const { posizione, passo } = dopo?.passo === (prima.passo + 1) % PASSI
      ? (dopo.tempo - udito <= udito - prima.tempo ? dopo : prima)
      : quantizza(udito, prima, prima.brano);
    return { posizione: posizione < this.#brano.sequenza.length ? posizione : 0, passo };
  }

  #uditoA(ctx: AudioContext, istante: number): number {
    // La coppia dice quale campione usciva dalle casse e quando: la latenza di uscita è già dentro.
    const { contextTime, performanceTime } = ctx.getOutputTimestamp?.() ?? {};
    // Appena partito il contesto la coppia vale zero, e in qualche browser il metodo manca.
    if (contextTime && performanceTime) return contextTime + (istante - performanceTime) / 1000;
    return ctx.currentTime - (ctx.outputLatency || 0) + (istante - performance.now()) / 1000;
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
    esito.passi.forEach(this.#esegui);
  };

  #esegui = ({ posizione, passo, tempo, colpi }: PassoPianificato): void => {
    if (!this.#ctx || !this.#uscita) return;
    this.#inAttesa.push({ posizione, passo, tempo });
    this.#annunciati.push({ posizione, passo, tempo, brano: this.#brano });
    if (this.#annunciati.length > PASSI) this.#annunciati.shift();
    // Gli annunci del processore si accumulano mentre questo thread è bloccato: quelli scaduti si saltano,
    // come fa il pianificatore, altrimenti suonerebbero tutti insieme.
    if (tempo < this.#ctx.currentTime) return;
    for (const colpo of colpi) SINTESI[colpo.voce](this.#ctx, this.#uscita, colpo.tempo, colpo.guadagno);
  };

  /* Una volta per contesto. Ogni impedimento, dal browser vecchio alla pagina senza HTTPS, vale false. */
  #caricaProcessore(ctx: AudioContext): Promise<boolean> {
    this.#processore ??= ctx.audioWorklet
      ? ctx.audioWorklet.addModule(INDIRIZZO_PROCESSORE).then(() => true, () => false)
      : Promise.resolve(false);
    return this.#processore;
  }

  /* Un nodo nuovo a ogni Avvia: non resta stato da azzerare, e il vecchio si spegne con la sua uscita. */
  #avviaProcessore(): void {
    if (!this.#ctx || !this.#uscita) return;
    const processorOptions: Partenza = { brano: this.#brano, cursore: this.#cursore, anticipo: ANTICIPO_S };
    const nodo = new AudioWorkletNode(this.#ctx, 'cassa', { numberOfInputs: 0, outputChannelCount: [1], processorOptions });
    nodo.port.onmessage = ({ data }: MessageEvent<PassoPianificato>) => this.#esegui(data);
    // Se il processore si rompe mentre suona, il prossimo Avvia usa il timer.
    nodo.onprocessorerror = () => {
      this.#processore = Promise.resolve(false);
      if (this.#nodo === nodo) this.ferma();
    };
    nodo.connect(this.#uscita);
    this.#nodo = nodo;
  }

  #comanda(comando: Comando): void {
    this.#nodo?.port.postMessage(comando);
  }

  /* L'occhio segue l'orecchio: il passo si accende quando il clock audio lo raggiunge. */
  #segui = (): void => {
    if (!this.#ctx) return;
    const udibile = this.#ctx.currentTime - (this.#ctx.outputLatency || 0);
    let { posizione, passo } = this.#istantanea;
    // Al ritorno da una scheda in secondo piano i passi arretrati sono migliaia: si tolgono in blocco.
    let raggiunti = 0;
    for (const attesa of this.#inAttesa) {
      if (attesa.tempo > udibile) break;
      ({ posizione, passo } = attesa);
      raggiunti++;
    }
    this.#inAttesa.splice(0, raggiunti);
    this.#pubblica({ inRiproduzione: true, posizione, passo });
    this.#fotogramma = requestAnimationFrame(this.#segui);
  };

  #pubblica(nuova: Istantanea): void {
    const { inRiproduzione, posizione, passo } = this.#istantanea;
    if (nuova.inRiproduzione === inRiproduzione && nuova.posizione === posizione && nuova.passo === passo) return;
    this.#istantanea = nuova;
    for (const ascoltatore of this.#ascoltatori) ascoltatore();
  }
}
