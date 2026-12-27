/*
 * src/modules/config.js
 *
 * ES6 export default — sintassi nativa del linguaggio, standardizzata
 * in ECMAScript 2015 (ES6). Non richiede RequireJS né Browserify per
 * funzionare concettualmente: è parte della specifica del linguaggio.
 * Webpack e Babel la gestiscono a compile time.
 *
 * Confronto sintattico tra i tre sistemi di moduli:
 *
 *   AMD (Step 2):
 *     define([], function() { return { STEP_COUNT: 16 }; });
 *
 *   CommonJS (Step 3):
 *     module.exports = { STEP_COUNT: 16 };
 *
 *   ES6 Modules (Step 4):
 *     export default { STEP_COUNT: 16 };
 *     — oppure —
 *     export const STEP_COUNT = 16;   (named export)
 *
 * La differenza tra export default e named export è semantica:
 * export default esporta un valore singolo senza nome (chi importa
 * sceglie il nome locale); named export esporta valori identificati
 * (chi importa deve usare il nome dichiarato, o un alias).
 *
 * Il vantaggio dei named export per Webpack è il tree shaking:
 * Webpack può analizzare staticamente quali export vengono importati
 * e rimuovere dal bundle quelli non usati. Con module.exports di
 * CommonJS questo non era possibile perché l'oggetto era dinamico.
 */

export const STEP_COUNT   = 16;
export const GROUP_SIZE   = 4;
export const DEFAULT_BPM  = 120;

export const INSTRUMENT_NAMES = [
  'Kick', 'Snare', 'Hat',  'Tom1',
  'Tom2', 'Clave', 'Cowbl','Shkr',
  'Clap', 'Rim',   'Cymb', 'Perc',
  'Bass1','Bass2', 'Lead', 'Pad'
];

export const SOUND_TYPES  = ['kick', 'snare', 'hat', 'clap', 'tom', 'perc'];
export const STEP_COLORS  = ['g0', 'g1', 'g2', 'g3'];
export const DEFAULT_SOUND_BY_GROUP = ['kick', 'snare', 'hat', 'clap'];
