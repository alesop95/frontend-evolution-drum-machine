import { memo } from 'react';
import { STEP_COLORS, GROUP_SIZE } from '../config.js';
const StepButton = memo(function StepButton({ index, active, on, onClick }) {
  const group = Math.floor(index / GROUP_SIZE);
  return (
    <div className={`step ${STEP_COLORS[group]}${active?' active':''}`} onClick={onClick}>
      <div className={`dot${on?' on':''}`} />
    </div>
  );
});
export default StepButton;
