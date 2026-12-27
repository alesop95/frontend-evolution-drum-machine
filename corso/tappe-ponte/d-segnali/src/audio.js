/*
 * Gli stessi suoni della tappa 0. Questo file non sa niente di Svelte: riceve un indice e suona.
 */

const DISSOLTO = 0.001; // una discesa esponenziale non può arrivare a zero

export function creaAudio() {
  let ctx = null;
  let analizzatore = null;

  function risveglia() {
    if (!ctx) {
      ctx = new AudioContext();
      analizzatore = ctx.createAnalyser();
      analizzatore.fftSize = 1024;
      analizzatore.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function guadagno(uscita, valore, istante, durata) {
    const nodo = ctx.createGain();
    nodo.gain.setValueAtTime(valore, istante);
    nodo.gain.exponentialRampToValueAtTime(DISSOLTO, istante + durata);
    nodo.connect(uscita);
    return nodo;
  }

  function filtro(uscita, tipo, frequenza, q) {
    const nodo = ctx.createBiquadFilter();
    nodo.type = tipo;
    nodo.frequency.value = frequenza;
    if (q) nodo.Q.value = q;
    nodo.connect(uscita);
    return nodo;
  }

  function rumore(uscita, istante, campioniS, durata) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * campioniS, ctx.sampleRate);
    const dati = buffer.getChannelData(0);
    for (let i = 0; i < dati.length; i++) dati[i] = Math.random() * 2 - 1;
    const sorgente = ctx.createBufferSource();
    sorgente.buffer = buffer;
    sorgente.connect(uscita);
    sorgente.start(istante);
    sorgente.stop(istante + durata);
  }

  function cassa(ora) {
    const volume = ctx.createGain();
    volume.gain.setValueAtTime(0, ora);
    volume.gain.linearRampToValueAtTime(0.9, ora + 0.005);
    volume.gain.exponentialRampToValueAtTime(DISSOLTO, ora + 0.35);
    volume.connect(analizzatore);
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(150, ora);
    osc.frequency.exponentialRampToValueAtTime(50, ora + 0.15);
    osc.connect(volume);
    osc.start(ora);
    osc.stop(ora + 0.4);
  }

  function rullante(ora) {
    rumore(guadagno(analizzatore, 0.8, ora, 0.18), ora, 0.15, 0.2);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 180;
    osc.connect(guadagno(analizzatore, 0.5, ora, 0.06));
    osc.start(ora);
    osc.stop(ora + 0.1);
  }

  function piatto(ora) {
    rumore(filtro(guadagno(analizzatore, 0.7, ora, 0.05), 'highpass', 7000), ora, 0.05, 0.06);
  }

  function battito(ora) {
    for (const inizio of [ora, ora + 0.012, ora + 0.024]) {
      rumore(filtro(guadagno(analizzatore, 0.5, inizio, 0.1), 'bandpass', 1200, 0.7), inizio, 0.04, 0.12);
    }
  }

  const VOCI = [cassa, rullante, piatto, battito];

  return {
    risveglia,
    suona(indice) {
      risveglia();
      VOCI[Math.floor(indice / 4)](ctx.currentTime);
    },
    /* Null finché nessun gesto ha aperto il contesto. */
    analizzatore: () => analizzatore,
  };
}
