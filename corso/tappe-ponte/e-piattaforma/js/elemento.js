// @ts-check
import { MotoreAudio } from '#macchina/motore.js';
import { disegnaOnda } from '#macchina/oscilloscopio.js';
import { StatoMacchina } from '#macchina/stato.js';

const STRUMENTI = [
  'KICK', 'SNARE', 'HAT', 'TOM1', 'TOM2', 'CLAVE', 'COWBL', 'SHKR',
  'CLAP', 'RIM', 'CYMB', 'PERC', 'BASS1', 'BASS2', 'LEAD', 'PAD',
];
const COLORI = ['red', 'orange', 'yellow', 'white'];
const ANGOLO_MAX = 150;

/** @type {Record<string, (angolo: number) => number>} */
const TASTI_MANOPOLA = {
  ArrowUp: (a) => a + 10,
  ArrowRight: (a) => a + 10,
  ArrowDown: (a) => a - 10,
  ArrowLeft: (a) => a - 10,
  Home: () => -ANGOLO_MAX,
  End: () => ANGOLO_MAX,
};

/**
 * <drum-machine>: collega lo stato al DOM scritto nella pagina.
 * La struttura resta nel light DOM: niente confine per style.css, ma anche identificatori globali,
 * quindi una sola macchina per documento.
 */
export class DrumMachine extends HTMLElement {
  #stato = new StatoMacchina();
  #collegamento = new AbortController();
  /** @type {HTMLElement[]} */ #spie = [];
  /** @type {HTMLElement[]} */ #passi = [];

  /** Per la console e per le prove: si legge e si comanda la macchina senza passare dal DOM. */
  get stato() { return this.#stato; }

  /* Può scattare più volte: ogni spostamento nel documento è uno scollegamento e un collegamento. */
  connectedCallback() {
    if (this.#passi.length === 0) this.#costruisci();

    // Un segnale già scattato resta tale: ogni collegamento vuole un controllore nuovo.
    this.#collegamento = new AbortController();
    const { signal } = this.#collegamento;
    const motore = new MotoreAudio(this.#stato, signal);

    this.#stato.addEventListener('cambio', () => this.#aggiorna(), { signal });

    this.#trova('#play-stop', HTMLButtonElement).addEventListener('click', () => {
      if (this.#stato.inRiproduzione) motore.ferma();
      else motore.avvia();
    }, { signal });

    this.#trova('#icon', HTMLButtonElement).addEventListener('click', () => {
      motore.risveglia();
      this.#stato.invertiMuto();
      if (this.#stato.muto) motore.zittisci();
    }, { signal });

    const tempo = this.#trova('#bpm-range', HTMLInputElement);
    tempo.addEventListener('input', () => this.#stato.impostaBpm(tempo.valueAsNumber), { signal });

    // Un ascoltatore per sedici bottoni: il clic risale, e closest trova il bottone anche dal punto.
    this.#trova('#bar', HTMLElement).addEventListener('click', (evento) => {
      const indice = this.#passi.findIndex((p) => p === trovaAntenato(evento, '.step'));
      if (indice < 0) return;
      motore.risveglia();
      if (this.#stato.inverti(indice)) motore.prova(indice);
    }, { signal });

    this.#collegaManopole(this.#trova('#tunes', HTMLElement), signal);
    disegnaOnda(this.#trova('#oscilloscope', HTMLCanvasElement), () => motore.analizzatore, signal);

    // Lo stato può essere cambiato mentre l'elemento era fuori dalla pagina.
    this.#aggiorna();
  }

  /* Un gesto solo toglie gli ascoltatori, ferma il motore e l'oscilloscopio, chiude il contesto audio. */
  disconnectedCallback() {
    this.#collegamento.abort();
  }

  /** La vista riletta per intero dallo stato: è la render() della tappa 0, e la si scrive ancora a mano. */
  #aggiorna() {
    const { passi, passo, inRiproduzione, muto, bpm, messaggio, audioAttivo } = this.#stato;
    this.#passi.forEach((bottone, i) => {
      bottone.setAttribute('aria-pressed', String(passi[i]));
      bottone.classList.toggle('active-step', i === passo);
      bottone.firstElementChild?.classList.toggle('clicked', passi[i]);
    });
    this.#spie.forEach((spia, i) => spia.classList.toggle('light-on', inRiproduzione && i === passo));

    const icona = this.#trova('#icon', HTMLElement);
    icona.textContent = muto ? '🔇' : '🔊';
    icona.classList.toggle('muted-icon', muto);
    icona.setAttribute('aria-pressed', String(muto));

    const play = this.#trova('#play-stop', HTMLElement);
    play.textContent = inRiproduzione ? '■ STOP' : '▶ PLAY';
    play.classList.toggle('playing', inRiproduzione);

    this.#trova('#bpm-range', HTMLInputElement).valueAsNumber = bpm;
    this.#trova('#bpm-display', HTMLElement).textContent = String(bpm);
    // La tappa 0 mostra "STEP 00" fra PLAY e il primo passo: si conserva.
    this.#trova('#step-display', HTMLElement).textContent =
      inRiproduzione ? `STEP ${String(passo + 1).padStart(2, '0')}` : 'STEP —';
    this.#trova('#status-text', HTMLElement).textContent = messaggio;
    this.#trova('#audio-dot', HTMLElement).classList.toggle('active', audioAttivo);
  }

  #costruisci() {
    for (const nome of STRUMENTI) {
      const canale = crea('div', 'tune');
      const spia = crea('div', 'light tune-element');
      const etichetta = crea('div', 'label tune-element');
      etichetta.textContent = nome;
      const manopola = crea('div', 'knob tune-element');
      manopola.tabIndex = 0;
      manopola.role = 'slider';
      manopola.ariaLabel = `${nome} knob`;
      manopola.ariaValueMin = String(-ANGOLO_MAX);
      manopola.ariaValueMax = String(ANGOLO_MAX);
      manopola.ariaValueNow = '0';
      manopola.append(crea('div', 'line tune-element'));
      canale.append(spia, etichetta, manopola);
      this.#trova('#tunes', HTMLElement).append(canale);
      this.#spie.push(spia);
    }
    STRUMENTI.forEach((nome, i) => {
      const barra = this.#trova('#bar', HTMLElement);
      if (i > 0 && i % 4 === 0) barra.append(crea('div', 'step-separator'));
      const bottone = crea('button', `step ${COLORI[Math.floor(i / 4)]}-step`);
      bottone.type = 'button';
      bottone.ariaLabel = `Step ${i + 1}, ${nome}`;
      bottone.append(crea('span', 'dot'));
      barra.append(bottone);
      this.#passi.push(bottone);
    });
  }

  /** @param {HTMLElement} fascia @param {AbortSignal} signal */
  #collegaManopole(fascia, signal) {
    /** Una quota per puntatore: due dita su due manopole non si disturbano. @type {Map<number, number>} */
    const ultimaY = new Map();
    fascia.addEventListener('pointerdown', (evento) => {
      const manopola = trovaAntenato(evento, '.knob');
      // La cattura manda qui il resto del gesto, anche fuori dalla manopola: niente ascoltatori su document.
      if (!manopola) return;
      manopola.setPointerCapture(evento.pointerId);
      ultimaY.set(evento.pointerId, evento.clientY);
    }, { signal });
    fascia.addEventListener('pointermove', (evento) => {
      const manopola = trovaAntenato(evento, '.knob');
      const prima = ultimaY.get(evento.pointerId);
      if (prima === undefined || !manopola?.hasPointerCapture(evento.pointerId)) return;
      ruota(manopola, (angolo) => angolo + prima - evento.clientY);
      ultimaY.set(evento.pointerId, evento.clientY);
    }, { signal });
    fascia.addEventListener('lostpointercapture', (evento) => ultimaY.delete(evento.pointerId), { signal });
    fascia.addEventListener('keydown', (evento) => {
      const manopola = trovaAntenato(evento, '.knob');
      const regola = TASTI_MANOPOLA[evento.key];
      if (!manopola || !regola) return;
      evento.preventDefault(); // le frecce scorrerebbero la pagina
      ruota(manopola, regola);
    }, { signal });
  }

  /**
   * querySelector con il tipo dichiarato: se la pagina non ha l'elemento, l'errore lo dice subito.
   * @template {HTMLElement} T
   * @param {string} selettore @param {new () => T} Tipo @returns {T}
   */
  #trova(selettore, Tipo) {
    const trovato = this.querySelector(selettore);
    if (!(trovato instanceof Tipo)) throw new Error(`<drum-machine>: manca ${selettore}`);
    return trovato;
  }
}

/**
 * @template {keyof HTMLElementTagNameMap} N
 * @param {N} nome @param {string} classi
 */
function crea(nome, classi) {
  const elemento = document.createElement(nome);
  elemento.className = classi;
  return elemento;
}

/** @param {Event} evento @param {string} selettore @returns {HTMLElement | null} */
function trovaAntenato(evento, selettore) {
  return evento.target instanceof Element ? evento.target.closest(selettore) : null;
}

/** @param {HTMLElement} manopola @param {(angolo: number) => number} regola */
function ruota(manopola, regola) {
  const angolo = Math.max(-ANGOLO_MAX, Math.min(ANGOLO_MAX, regola(Number(manopola.ariaValueNow))));
  manopola.ariaValueNow = String(angolo);
  const linea = manopola.querySelector('.line');
  if (linea instanceof HTMLElement) linea.style.transform = `translateX(-50%) rotate(${angolo}deg)`;
}
