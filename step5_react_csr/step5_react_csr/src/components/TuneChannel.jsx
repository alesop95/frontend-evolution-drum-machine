/*
 * src/components/TuneChannel.jsx
 *
 * Componente per un singolo canale strumentale (LED + label + knob).
 * Riceve props da App e non gestisce stato proprio: è un componente puro.
 *
 * La label è cliccabile per ciclare il tipo di suono —
 * stessa funzionalità degli step precedenti, ma ora la logica
 * è in onCycle (prop) e il componente non sa nulla di SOUND_TYPES.
 * Questa separazione è il pattern "lifting state up" di React:
 * lo stato vive al livello più alto che ne ha bisogno (App via hook),
 * i componenti figlio ricevono valori e callback via props.
 */

import { memo, useRef } from 'react';

const TuneChannel = memo(function TuneChannel({ index, name, active, onCycle }) {
  const lineRef = useRef(null);
  const rotRef  = useRef(-30);
  const dragRef = useRef(false);
  const startYRef = useRef(0);

  const onMouseDown = (e) => {
    dragRef.current  = true;
    startYRef.current = e.clientY;
    e.preventDefault();
  };

  const onMouseMove = (e) => {
    if (!dragRef.current) return;
    const delta = startYRef.current - e.clientY;
    rotRef.current = Math.max(-150, Math.min(150, rotRef.current + delta));
    startYRef.current = e.clientY;
    if (lineRef.current) {
      lineRef.current.style.transform = `translateX(-50%) rotate(${rotRef.current}deg)`;
    }
  };

  const onMouseUp = () => { dragRef.current = false; };

  return (
    <div
      className="tune"
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
    >
      <div className={`led${active ? ' on' : ''}`} />
      <div
        className="tune-label"
        title="Clicca per cambiare tipo di suono"
        onClick={() => onCycle(index)}
      >
        {name}
      </div>
      <div className="knob" onMouseDown={onMouseDown}>
        <div className="knob-line" ref={lineRef} />
      </div>
    </div>
  );
});

export default TuneChannel;
