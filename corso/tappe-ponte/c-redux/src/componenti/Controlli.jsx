import { PureComponent } from 'react';
import { legacy_connect as connect } from 'react-redux';
import { avvia, commutaMuto, ferma, impostaBpm } from '../azioni/creatori.js';
import { BPM_MAX, BPM_MIN } from '../config.js';

export class Controlli extends PureComponent {
  constructor(props) {
    super(props);
    this.alTempo = this.alTempo.bind(this);
  }

  alTempo(evento) {
    this.props.impostaBpm(Number(evento.target.value));
  }

  render() {
    const { suona, muto, bpm, avvia, ferma, commutaMuto } = this.props;
    return (
      <div id="controls-left">
        <span id="icon" className={muto ? 'muted-icon' : ''} title="Toggle mute" onClick={commutaMuto}>
          {muto ? '🔇' : '🔊'}
        </span>
        <button id="play-stop" className={suona ? 'playing' : ''} onClick={suona ? ferma : avvia}>
          {suona ? '■ STOP' : '▶ PLAY'}
        </button>
        <span className="control-label">BPM</span>
        <input
          type="range" id="bpm-range" min={BPM_MIN} max={BPM_MAX} step="1"
          value={bpm} onChange={this.alTempo}
        />
        <span id="bpm-display">{bpm}</span>
      </div>
    );
  }
}

const mapStateToProps = ({ ritmo, trasporto }) => ({
  muto: ritmo.muto,
  suona: trasporto.suona,
  bpm: trasporto.bpm,
});

export default connect(mapStateToProps, { avvia, ferma, commutaMuto, impostaBpm })(Controlli);
