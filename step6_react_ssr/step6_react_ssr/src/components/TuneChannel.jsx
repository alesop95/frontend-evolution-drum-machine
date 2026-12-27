import { memo, useRef } from 'react';
const TuneChannel = memo(function TuneChannel({ index, name, active, onCycle }) {
  const lineRef=useRef(null),rotRef=useRef(-30),dragRef=useRef(false),startYRef=useRef(0);
  const onMouseDown=(e)=>{dragRef.current=true;startYRef.current=e.clientY;e.preventDefault();};
  const onMouseMove=(e)=>{if(!dragRef.current)return;rotRef.current=Math.max(-150,Math.min(150,rotRef.current+(startYRef.current-e.clientY)));startYRef.current=e.clientY;if(lineRef.current)lineRef.current.style.transform=`translateX(-50%) rotate(${rotRef.current}deg)`;};
  const onMouseUp=()=>{dragRef.current=false;};
  return (
    <div className="tune" onMouseMove={onMouseMove} onMouseUp={onMouseUp} onMouseLeave={onMouseUp}>
      <div className={`led${active?' on':''}`}/>
      <div className="tune-label" onClick={()=>onCycle(index)}>{name}</div>
      <div className="knob" onMouseDown={onMouseDown}><div className="knob-line" ref={lineRef}/></div>
    </div>
  );
});
export default TuneChannel;
