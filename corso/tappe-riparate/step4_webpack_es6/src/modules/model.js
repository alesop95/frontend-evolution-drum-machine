/*
 * src/modules/model.js
 *
 * Prima versione del Model scritta con la sintassi ES6 completa:
 * - import/export nativi
 * - class con metodi e stato privato simulato con convenzione _
 * - arrow functions per i metodi inline
 * - destructuring nei parametri
 * - Array.from() e spread operator
 * - const/let al posto di var
 *
 * Nota sul design: ES6 introduce la keyword class ma NON introduce
 * la vera privacy dei campi — quella arriva con i campi privati (#)
 * in ES2022. In questo step il "privato" è ancora una convenzione
 * (prefisso _), non una garanzia del linguaggio.
 * La vera privacy dei campi è mostrata nello step successivo (React).
 *
 * La classe Model è un singleton esportato come istanza, non come
 * costruttore. Questo è un pattern comune nell'era pre-React per
 * avere un unico stato globale con interfaccia orientata agli oggetti.
 */

import {
  STEP_COUNT,
  GROUP_SIZE,
  DEFAULT_BPM,
  INSTRUMENT_NAMES,
  SOUND_TYPES,
  DEFAULT_SOUND_BY_GROUP
} from './config.js';

class DrumModel {
  constructor() {
    this._steps       = Array(STEP_COUNT).fill(false);
    this._backup      = Array(STEP_COUNT).fill(false);
    this._activeIndex = 0;
    this._mute        = false;
    this._playing     = false;
    this._bpm         = DEFAULT_BPM;
    this._soundTypes  = INSTRUMENT_NAMES.map((_, i) =>
      DEFAULT_SOUND_BY_GROUP[Math.floor(i / GROUP_SIZE)] ?? 'perc'
    );
  }

  /* ── Getters (ES6 property accessors) ──────────────────────────────────── */

  get steps()       { return [...this._steps]; }          // spread invece di slice
  get activeIndex() { return this._activeIndex; }
  get muted()       { return this._mute; }
  get playing()     { return this._playing; }
  get bpm()         { return this._bpm; }

  getSoundType(i)  { return this._soundTypes[i]; }
  isStepActive(i)  { return this._steps[i] === true; }

  /* ── Mutatori ───────────────────────────────────────────────────────────── */

  toggleStep(i) {
    this._steps[i] = !this._steps[i];
  }

  advanceClock() {
    this._activeIndex = (this._activeIndex + 1) % STEP_COUNT;
  }

  resetClock() {
    this._activeIndex = -1;
  }

  set playing(v)  { this._playing = Boolean(v); }
  set bpm(v)      { this._bpm = parseInt(v, 10); }

  toggleMute() {
    if (!this._mute) {
      this._backup = [...this._steps];
      this._steps  = Array(STEP_COUNT).fill(false);
    } else {
      this._steps  = [...this._backup];
      this._backup = Array(STEP_COUNT).fill(false);
    }
    this._mute = !this._mute;
  }

  cycleSoundType(i) {
    const types = SOUND_TYPES;
    const next  = (types.indexOf(this._soundTypes[i]) + 1) % types.length;
    this._soundTypes[i] = types[next];
    return this._soundTypes[i];
  }

  setDemoPattern() {
    [0, 4, 8, 12, 2, 6, 10, 14].forEach(i => { this._steps[i] = true; });
  }

  reset() {
    this._steps       = Array(STEP_COUNT).fill(false);
    this._backup      = Array(STEP_COUNT).fill(false);
    this._activeIndex = 0;
    this._mute        = false;
    this._playing     = false;
    this._bpm         = DEFAULT_BPM;
    this._soundTypes  = INSTRUMENT_NAMES.map((_, i) =>
      DEFAULT_SOUND_BY_GROUP[Math.floor(i / GROUP_SIZE)] ?? 'perc'
    );
  }
}

/*
 * Singleton: una sola istanza per tutta l'applicazione.
 * Chi fa import Model from './model.js' riceve sempre la stessa istanza.
 * Questo è il limite che React risolverà: con lo stato nei componenti
 * non serve un singleton globale — ogni componente ha il proprio stato.
 */
export default new DrumModel();
