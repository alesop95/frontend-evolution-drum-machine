// @ts-check

/**
 * Disegna l'onda a ogni fotogramma finché il segnale non scatta.
 * @param {HTMLCanvasElement} canvas
 * @param {() => AnalyserNode | null} leggiAnalizzatore null finché l'audio non è partito
 * @param {AbortSignal} segnale
 */
export function disegnaOnda(canvas, leggiAnalizzatore, segnale) {
  const penna = canvas.getContext('2d');
  if (!penna) return;
  const campioni = new Uint8Array(512);
  let fotogramma = 0;

  // Segue la misura dell'elemento, non della finestra: scatta anche se cambia solo il contenitore.
  const misura = new ResizeObserver(() => {
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
  });
  misura.observe(canvas);

  const disegna = () => {
    fotogramma = requestAnimationFrame(disegna);
    const { width: w, height: h } = canvas;
    const analizzatore = leggiAnalizzatore();
    penna.clearRect(0, 0, w, h);
    penna.beginPath();
    if (analizzatore) {
      analizzatore.getByteTimeDomainData(campioni);
      penna.strokeStyle = penna.shadowColor = '#00ff88';
      penna.lineWidth = 1.5;
      penna.shadowBlur = 4;
      campioni.forEach((v, i) => penna.lineTo((i / campioni.length) * w, (v / 128) * (h / 2)));
    } else {
      penna.strokeStyle = '#1a3a2a';
      penna.lineWidth = 1;
      penna.shadowBlur = 0;
      penna.moveTo(0, h / 2);
      penna.lineTo(w, h / 2);
    }
    penna.stroke();
  };
  disegna();

  segnale.addEventListener('abort', () => {
    cancelAnimationFrame(fotogramma);
    misura.disconnect();
  }, { once: true });
}
