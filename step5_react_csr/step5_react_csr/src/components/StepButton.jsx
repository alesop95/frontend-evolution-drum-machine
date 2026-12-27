/*
 * src/components/StepButton.jsx
 *
 * Componente atomico per un singolo step button.
 *
 * VIRTUAL DOM in pratica:
 * Quando l'utente clicca uno step, il custom hook aggiorna l'array steps[].
 * React confronta il Virtual DOM precedente con quello nuovo.
 * Solo il componente <StepButton> il cui prop `active` o `on` è cambiato
 * viene ri-renderizzato. Gli altri 15 StepButton non vengono toccati.
 *
 * Negli step 0-4, _render() iterava TUTTI i 16 step ad ogni tick,
 * anche se uno solo cambiava. Il Virtual DOM elimina questa ridondanza.
 *
 * React.memo (opzionale qui ma didatticamente esplicito): impedisce
 * il re-render se le props non sono cambiate per referenza.
 * Con un array di 16 step la differenza è impercettibile, ma con
 * una griglia 32x16 (512 celle) il risparmio sarebbe misurabile.
 */

import { memo } from 'react';
import { STEP_COLORS, GROUP_SIZE } from '../config.js';

const StepButton = memo(function StepButton({ index, active, on, onClick }) {
  const group = Math.floor(index / GROUP_SIZE);

  return (
    <div
      className={`step ${STEP_COLORS[group]}${active ? ' active' : ''}`}
      onClick={onClick}
      data-step={index}
    >
      <div className={`dot${on ? ' on' : ''}`} />
    </div>
  );
});

export default StepButton;
