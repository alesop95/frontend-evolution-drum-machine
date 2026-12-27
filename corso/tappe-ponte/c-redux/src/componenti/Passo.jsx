import { PureComponent } from 'react';
import { legacy_connect as connect } from 'react-redux';
import { commutaPasso } from '../azioni/creatori.js';
import { COLORI, PASSI_PER_GRUPPO } from '../config.js';

export class Passo extends PureComponent {
  constructor(props) {
    super(props);
    // Senza questo legame, quando React chiama il gestore `this` vale undefined.
    this.alClic = this.alClic.bind(this);
  }

  alClic() {
    this.props.commutaPasso(this.props.indice);
  }

  render() {
    const { indice, acceso, attivo } = this.props;
    const colore = COLORI[Math.floor(indice / PASSI_PER_GRUPPO)];
    return (
      <div
        className={`step ${colore}-step${attivo ? ' active-step' : ''}`}
        step-number={indice}
        tune-index={indice}
        onClick={this.alClic}
      >
        <div className={acceso ? 'dot clicked' : 'dot'} />
      </div>
    );
  }
}

const mapStateToProps = (stato, { indice }) => ({
  acceso: stato.ritmo.accesi[indice],
  attivo: stato.trasporto.passoAttivo === indice,
});

export default connect(mapStateToProps, { commutaPasso })(Passo);
