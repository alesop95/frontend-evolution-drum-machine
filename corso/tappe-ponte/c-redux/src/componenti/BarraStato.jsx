import { PureComponent } from 'react';
import { legacy_connect as connect } from 'react-redux';

export class BarraStato extends PureComponent {
  render() {
    const { audioAttivo, messaggio } = this.props;
    return (
      <div id="status-bar">
        <span>
          <span className={audioAttivo ? 'status-dot active' : 'status-dot'} id="audio-dot" />
          Web Audio API
        </span>
        <span id="status-text">{messaggio}</span>
        <span>ACTM · React · Redux</span>
      </div>
    );
  }
}

// Il messaggio si ricava dallo stato: conservarlo vorrebbe dire tenerlo allineato a mano.
function messaggioDi({ trasporto, audio }) {
  if (trasporto.suona) return `Playing at ${trasporto.bpm} BPM`;
  if (trasporto.giaFermato) return 'Stopped';
  return audio.attivo ? 'Web Audio API active' : 'Click PLAY to start';
}

const mapStateToProps = (stato) => ({
  audioAttivo: stato.audio.attivo,
  messaggio: messaggioDi(stato),
});

export default connect(mapStateToProps)(BarraStato);
