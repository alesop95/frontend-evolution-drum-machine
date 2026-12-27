// Web Audio, senza alcuna notizia di Redux o React. Gli stessi quattro suoni della tappa 0.
export default function creaMotore() {
  let ctx = null;
  let analizzatore = null;
  let campioni = null;

  // Restituisce true soltanto la prima volta, quando il contesto nasce.
  function attiva() {
    const nuovo = ctx === null;
    if (nuovo) {
      ctx = new AudioContext();
      analizzatore = ctx.createAnalyser();
      analizzatore.fftSize = 1024;
      analizzatore.connect(ctx.destination);
      campioni = new Uint8Array(analizzatore.frequencyBinCount);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return nuovo;
  }

  function leggiOnda() {
    analizzatore.getByteTimeDomainData(campioni);
    return campioni;
  }

  function guadagno(uscita, valore, da, durata) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(valore, da);
    if (durata) g.gain.exponentialRampToValueAtTime(0.001, da + durata);
    g.connect(uscita);
    return g;
  }

  function rumore(uscita, secondi, da, fine) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * secondi, ctx.sampleRate);
    const dati = buffer.getChannelData(0);
    for (let i = 0; i < dati.length; i++) dati[i] = Math.random() * 2 - 1;
    const sorgente = ctx.createBufferSource();
    sorgente.buffer = buffer;
    sorgente.connect(uscita);
    sorgente.start(da);
    sorgente.stop(da + fine);
  }

  function filtro(uscita, tipo, frequenza, q) {
    const f = ctx.createBiquadFilter();
    f.type = tipo;
    f.frequency.value = frequenza;
    if (q) f.Q.value = q;
    f.connect(uscita);
    return f;
  }

  function cassa(ora) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, ora);
    g.gain.linearRampToValueAtTime(0.9, ora + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, ora + 0.35);
    g.connect(analizzatore);
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(150, ora);
    osc.frequency.exponentialRampToValueAtTime(50, ora + 0.15);
    osc.connect(g);
    osc.start(ora);
    osc.stop(ora + 0.4);
  }

  function rullante(ora) {
    rumore(guadagno(analizzatore, 0.8, ora, 0.18), 0.15, ora, 0.2);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 180;
    osc.connect(guadagno(analizzatore, 0.5, ora, 0.06));
    osc.start(ora);
    osc.stop(ora + 0.1);
  }

  function piatto(ora) {
    rumore(filtro(guadagno(analizzatore, 0.7, ora, 0.05), 'highpass', 7000), 0.05, ora, 0.06);
  }

  function battito(ora) {
    for (let k = 0; k < 3; k++) {
      const da = ora + k * 0.012;
      rumore(filtro(guadagno(analizzatore, 0.5, da, 0.1), 'bandpass', 1200, 0.7), 0.04, da, 0.12);
    }
  }

  const SUONI = [cassa, rullante, piatto, battito];

  return {
    attiva,
    leggiOnda,
    suona: (indice) => SUONI[Math.floor(indice / 4)](ctx.currentTime),
  };
}
