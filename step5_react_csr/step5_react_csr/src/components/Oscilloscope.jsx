/*
 * src/components/Oscilloscope.jsx
 *
 * Componente che racchiude il canvas dell'oscilloscopio.
 * Usa il custom hook useOscilloscope per tutta la logica
 * di rendering e lifecycle — il JSX è ridotto al minimo.
 *
 * Questo pattern (hook + thin wrapper component) è idiomatico React:
 * i componenti descrivono la struttura, i hook contengono la logica.
 */

import { useOscilloscope } from '../hooks/useOscilloscope.js';

export default function Oscilloscope() {
  const canvasRef = useOscilloscope();

  return (
    <div className="osc-wrap">
      <span className="osc-label">Oscilloscope</span>
      <canvas className="oscilloscope" ref={canvasRef} />
    </div>
  );
}
