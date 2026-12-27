import { PureComponent } from 'react';

const limita = (gradi) => Math.max(-150, Math.min(150, gradi));

// La rotazione non interessa a nessun altro: resta stato locale, fuori dal negozio.
export default class Manopola extends PureComponent {
  constructor(props) {
    super(props);
    this.state = { gradi: null };
    this.ultimaY = null; // non serve a render(), quindi non sta in this.state
    this.alPremere = this.alPremere.bind(this);
    this.alMuovere = this.alMuovere.bind(this);
    this.alRilasciare = this.alRilasciare.bind(this);
  }

  componentDidMount() {
    // Sul documento, perché il trascinamento esce quasi subito dalla manopola.
    document.addEventListener('mousemove', this.alMuovere);
    document.addEventListener('mouseup', this.alRilasciare);
  }

  componentWillUnmount() {
    document.removeEventListener('mousemove', this.alMuovere);
    document.removeEventListener('mouseup', this.alRilasciare);
  }

  alPremere(evento) {
    this.ultimaY = evento.clientY;
    evento.preventDefault();
  }

  alMuovere(evento) {
    if (this.ultimaY === null) return;
    const delta = this.ultimaY - evento.clientY;
    this.ultimaY = evento.clientY;
    this.setState(({ gradi }) => ({ gradi: limita((gradi ?? -30) + delta) }));
  }

  alRilasciare() {
    this.ultimaY = null;
  }

  render() {
    const { gradi } = this.state;
    const stile = gradi === null ? undefined : { transform: `translateX(-50%) rotate(${gradi}deg)` };
    return (
      <div className="knob tune-element" tune-index={this.props.indice} onMouseDown={this.alPremere}>
        <div className="line tune-element" style={stile} />
      </div>
    );
  }
}
