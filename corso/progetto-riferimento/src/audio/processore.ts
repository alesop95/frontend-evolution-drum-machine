import type { Brano } from '../dominio/tipi.ts';
import { campioneCassa } from './cassa.ts';
import { pianifica, type Cursore } from './pianificatore.ts';

/* Il thread audio ha un ambiente globale proprio, che le librerie di tipi del DOM non descrivono. */
declare const currentTime: number;
declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(nome: string, classe: new (opzioni: { processorOptions: Partenza }) => object): void;

export interface Partenza {
  readonly brano: Brano;
  readonly cursore: Cursore;
  /* Quanto prima annunciare un passo, perché il thread principale faccia in tempo a suonare le altre voci. */
  readonly anticipo: number;
}

/* Dal thread principale arriva il brano nuovo, oppure la richiesta di finire. */
export type Comando = Brano | 'ferma';

/* A 200 bpm un sedicesimo dura 75 ms e una cassa 380: fra code e colpi annunciati se ne tengono 8. */
const CASSE = 8;
const SPEGNIMENTO_S = 0.1;

/*
 * Qui il pianificatore gira sul thread audio, chiamato da chi chiede i campioni: nessun timer può
 * arrivare tardi. Decide tutti i passi, suona la cassa e annuncia il resto al thread principale. Se i
 * due thread pianificassero ciascuno per sé, al primo cambio di tempo le griglie si separerebbero.
 */
class ProcessoreCassa extends AudioWorkletProcessor {
  #brano: Brano;
  #cursore: Cursore;
  #anticipo: number;
  #fine = Infinity;
  /* Memoria fissa, usata a rotazione: creare oggetti a ogni blocco sveglierebbe il garbage collector. */
  #tempi = new Float64Array(CASSE).fill(-1);
  #guadagni = new Float64Array(CASSE);
  #prossima = 0;

  constructor({ processorOptions }: { processorOptions: Partenza }) {
    super();
    this.#brano = processorOptions.brano;
    this.#cursore = processorOptions.cursore;
    this.#anticipo = processorOptions.anticipo;
    this.port.onmessage = ({ data }: MessageEvent<Comando>) => {
      if (data === 'ferma') this.#fine = currentTime + SPEGNIMENTO_S;
      else this.#brano = data;
    };
  }

  /* Un blocco di 128 campioni. Restituire false dice al browser che il nodo si può eliminare. */
  process(_ingressi: Float32Array[][], [uscita]: Float32Array[][]): boolean {
    const campioni = uscita?.[0];
    if (!campioni) return true;
    // Il controllo evita di creare un esito vuoto a ogni blocco: si pianifica solo quando serve.
    if (this.#cursore.tempo < currentTime + this.#anticipo) this.#avanza();

    for (let voce = 0; voce < CASSE; voce++) {
      const tempo = this.#tempi[voce]!;
      const guadagno = this.#guadagni[voce]!;
      if (guadagno === 0) continue;
      for (let i = 0; i < campioni.length; i++) {
        campioni[i]! += campioneCassa(currentTime + i / sampleRate - tempo, guadagno);
      }
    }
    return currentTime < this.#fine;
  }

  #avanza(): void {
    const esito = pianifica(this.#brano, this.#cursore, currentTime, currentTime + this.#anticipo);
    this.#cursore = esito.cursore;
    for (const passo of esito.passi) {
      for (const colpo of passo.colpi) {
        if (colpo.voce !== 'kick') continue;
        this.#tempi[this.#prossima] = colpo.tempo;
        this.#guadagni[this.#prossima] = colpo.guadagno;
        this.#prossima = (this.#prossima + 1) % CASSE;
      }
      this.port.postMessage({ ...passo, colpi: passo.colpi.filter((c) => c.voce !== 'kick') });
    }
  }
}

registerProcessor('cassa', ProcessoreCassa);
