/*
 * src/hooks/useOscilloscope.js
 *
 * useRef per il canvas: React gestisce il ciclo di vita del DOM,
 * ma il canvas richiede accesso imperativo al contesto 2D.
 * useRef restituisce un oggetto { current } che persiste tra render
 * senza causarne di nuovi — il modo React di mantenere un riferimento
 * a un nodo DOM senza forzare un re-render al cambio.
 *
 * useEffect avvia il loop requestAnimationFrame al mount del componente
 * e lo ferma all'unmount tramite il flag `alive`. Senza questo cleanup
 * il loop continuerebbe anche dopo che il componente fosse rimosso
 * dalla pagina — memory leak classico degli step precedenti.
 */

import { useRef, useEffect } from 'react';
import Audio from '../audio.js';

export function useOscilloscope() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let alive  = true;

    const resize = () => {
      canvas.width  = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      if (!alive) return;
      requestAnimationFrame(draw);

      const { width: w, height: h } = canvas;
      ctx.clearRect(0, 0, w, h);

      const data = Audio.getWaveform();
      if (!data) {
        ctx.strokeStyle = '#0f1e2d';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
        return;
      }

      const len = Audio.bufferLength;
      ctx.strokeStyle = '#61dafb';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < len; i++) {
        const x = (i / len) * w;
        const y = ((data[i] - 128) / 128) * (h / 2) + h / 2;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    draw();

    return () => {
      alive = false;
      window.removeEventListener('resize', resize);
    };
  }, []);

  return canvasRef;
}
