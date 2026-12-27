/*
 * Un attachment: Svelte chiama la funzione quando il canvas è nella pagina, e la funzione
 * restituita quando lo toglie. Il disegno segue i fotogrammi, non i segnali.
 */
export const oscilloscopio = (audio) => (canvas) => {
  const g = canvas.getContext('2d');
  let campioni = null;
  let richiesta = 0;

  function misura() {
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
  }

  function disegna() {
    richiesta = requestAnimationFrame(disegna);
    const { width: w, height: h } = canvas;
    const analizzatore = audio.analizzatore();
    g.clearRect(0, 0, w, h);
    g.beginPath();

    if (!analizzatore) {
      g.strokeStyle = '#1a3a2a';
      g.lineWidth = 1;
      g.moveTo(0, h / 2);
      g.lineTo(w, h / 2);
      g.stroke();
      return;
    }

    campioni ??= new Uint8Array(analizzatore.frequencyBinCount);
    analizzatore.getByteTimeDomainData(campioni);
    g.strokeStyle = '#00ff88';
    g.lineWidth = 1.5;
    g.shadowColor = '#00ff88';
    g.shadowBlur = 4;
    campioni.forEach((v, i) => g.lineTo((i / campioni.length) * w, (v / 128) * (h / 2)));
    g.stroke();
    g.shadowBlur = 0;
  }

  misura();
  window.addEventListener('resize', misura);
  disegna();

  return () => {
    cancelAnimationFrame(richiesta);
    window.removeEventListener('resize', misura);
  };
};
