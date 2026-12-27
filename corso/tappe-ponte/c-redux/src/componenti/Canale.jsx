import { PureComponent } from 'react';
import { legacy_connect as connect } from 'react-redux';
import { STRUMENTI } from '../config.js';
import Manopola from './Manopola.jsx';

export class Canale extends PureComponent {
  render() {
    const { indice, illuminato } = this.props;
    return (
      <div className="tune">
        <div className={`light tune-element${illuminato ? ' light-on' : ''}`} tune-index={indice} />
        <div className="label tune-element">{STRUMENTI[indice]}</div>
        <Manopola indice={indice} />
      </div>
    );
  }
}

const mapStateToProps = ({ trasporto }, { indice }) => ({
  illuminato: trasporto.suona && trasporto.passoAttivo === indice,
});

export default connect(mapStateToProps)(Canale);
