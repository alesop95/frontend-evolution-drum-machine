import {
  battutaVuota, contatore, intervalloMs, messaggio, motivoIniziale, passoSuccessivo,
} from './regole.js';

/*
 * Lo stato della macchina, fuori dai componenti. L'estensione .svelte.js dice al compilatore di
 * trasformare le rune: ogni campo $state diventa un segnale, ogni $derived un derivato.
 */
export class Macchina {
  passi = $state(motivoIniziale());   // un array $state è un proxy: un segnale per ogni posizione
  corrente = $state(0);
  inRiproduzione = $state(false);
  muta = $state(false);
  bpm = $state(120);
  audioPronto = $state(false);
  #fermata = $state(false);

  intervallo = $derived(intervalloMs(this.bpm));
  contatore = $derived(contatore(this.inRiproduzione, this.corrente));
  messaggio = $derived(messaggio({
    inRiproduzione: this.inRiproduzione,
    bpm: this.bpm,
    fermata: this.#fermata,
    audioPronto: this.audioPronto,
  }));

  // Nessuno li mostra a schermo, quindi non sono segnali.
  #copia = battutaVuota();
  #audio;

  constructor(audio) {
    this.#audio = audio;
  }

  /* Il browser concede l'audio solo dentro un gesto: ogni gestore passa da qui per primo. */
  #risveglia() {
    this.#audio.risveglia();
    this.audioPronto = true;
  }

  alternaPasso(indice) {
    this.#risveglia();
    this.passi[indice] = !this.passi[indice];
    if (this.passi[indice]) this.#audio.suona(indice);
  }

  alternaRiproduzione() {
    this.#risveglia();
    this.inRiproduzione = !this.inRiproduzione;
    this.#fermata = !this.inRiproduzione;
    this.corrente = -1;
  }

  alternaMuto() {
    this.#risveglia();
    if (this.muta) {
      this.passi = this.#copia;
    } else {
      this.#copia = $state.snapshot(this.passi);
      this.passi = battutaVuota();
    }
    this.muta = !this.muta;
  }

  avanza() {
    this.corrente = passoSuccessivo(this.corrente);
    if (!this.muta && this.passi[this.corrente]) this.#audio.suona(this.corrente);
  }
}
