/*
 * src/config.js
 * Costanti dell'applicazione. Identico agli step precedenti
 * ma ora ogni componente React importa solo ciò che usa —
 * tree shaking garantisce che nulla di superfluo finisca nel bundle.
 */
export const STEP_COUNT   = 16;
export const GROUP_SIZE   = 4;
export const DEFAULT_BPM  = 120;

export const INSTRUMENT_NAMES = [
  'Kick','Snare','Hat', 'Tom1',
  'Tom2','Clave','Cowbl','Shkr',
  'Clap','Rim',  'Cymb', 'Perc',
  'Bass1','Bass2','Lead','Pad'
];

export const SOUND_TYPES           = ['kick','snare','hat','clap','tom','perc'];
export const STEP_COLORS           = ['g0','g1','g2','g3'];
export const DEFAULT_SOUND_BY_GROUP = ['kick','snare','hat','clap'];
