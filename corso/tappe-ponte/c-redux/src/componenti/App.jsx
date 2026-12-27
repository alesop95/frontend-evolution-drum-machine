import { Component, Fragment } from 'react';
import { PASSI, PASSI_PER_GRUPPO } from '../config.js';
import BarraStato from './BarraStato.jsx';
import Canale from './Canale.jsx';
import Contatore from './Contatore.jsx';
import Controlli from './Controlli.jsx';
import Oscilloscopio from './Oscilloscopio.jsx';
import Passo from './Passo.jsx';

const INDICI = Array.from({ length: PASSI }, (_, i) => i);

// Non legge lo stato: ogni pezzo collegato si prende da solo ciò che gli serve.
export default class App extends Component {
  render() {
    return (
      <Fragment>
        <div id="controls">
          <Controlli />
          <Contatore />
        </div>
        <div id="tunes">
          {INDICI.map((i) => <Canale key={i} indice={i} />)}
        </div>
        <div id="bar">
          {INDICI.map((i) => (
            <Fragment key={i}>
              {i > 0 && i % PASSI_PER_GRUPPO === 0 && <div className="step-separator" />}
              <Passo indice={i} />
            </Fragment>
          ))}
        </div>
        <Oscilloscopio leggiOnda={this.props.leggiOnda} />
        <BarraStato />
      </Fragment>
    );
  }
}
