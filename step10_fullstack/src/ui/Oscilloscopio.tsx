import { useEffect, useRef } from 'react';
import type { MotoreAudio } from '../audio/motore.ts';

/*
 * Sessanta fotogrammi al secondo non passano dallo stato: il canvas si disegna in modo imperativo
 * dentro un effetto, e la pulizia ferma l'animazione quando la riproduzione finisce.
 */
export function Oscilloscopio({ motore, attivo }: { motore: MotoreAudio; attivo: boolean }) {
  const tela = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = tela.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const stile = getComputedStyle(canvas);
    const scala = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * scala;
    canvas.height = canvas.clientHeight * scala;
    ctx.lineWidth = 1.5 * scala;
    ctx.strokeStyle = stile.getPropertyValue('--verde').trim() || 'lime';

    const campioni = new Uint8Array(1024);
    let fotogramma = 0;

    const disegna = () => {
      const analizzatore = attivo ? motore.analizzatore : null;
      if (analizzatore) analizzatore.getByteTimeDomainData(campioni);
      else campioni.fill(128);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.beginPath();
      campioni.forEach((v, i) => {
        ctx.lineTo((i / (campioni.length - 1)) * canvas.width, (v / 255) * canvas.height);
      });
      ctx.stroke();
      if (attivo) fotogramma = requestAnimationFrame(disegna);
    };
    disegna();
    return () => cancelAnimationFrame(fotogramma);
  }, [motore, attivo]);

  return (
    <section aria-labelledby="titolo-onda">
      <h2 id="titolo-onda">Forma d'onda</h2>
      <canvas ref={tela} className="onda" role="img" aria-label="Forma d'onda del suono in uscita" />
    </section>
  );
}
