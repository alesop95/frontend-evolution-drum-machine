import { PureComponent } from 'react';
import { legacy_connect as connect } from 'react-redux';

// Separato da Controlli: cambia a ogni battito, e così il battito non ridisegna i comandi.
export class Contatore extends PureComponent {
  render() {
    return <span id="step-display">{this.props.testo}</span>;
  }
}

const mapStateToProps = ({ trasporto: { suona, passoAttivo } }) => ({
  testo: suona ? `STEP ${String(passoAttivo + 1).padStart(2, '0')}` : 'STEP —',
});

export default connect(mapStateToProps)(Contatore);
