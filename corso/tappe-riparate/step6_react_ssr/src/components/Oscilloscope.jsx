import { useOscilloscope } from '../hooks/useOscilloscope.js';
export default function Oscilloscope() {
  const canvasRef = useOscilloscope();
  return (
    <div className="osc-wrap">
      <span className="osc-label">Oscilloscope</span>
      <canvas className="oscilloscope" ref={canvasRef}/>
    </div>
  );
}
