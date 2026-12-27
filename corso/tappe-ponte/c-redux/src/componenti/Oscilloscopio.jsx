import { PureComponent, createRef } from 'react';
import { legacy_connect as connect } from 'react-redux';

/*
 * Due faccende, ridimensionare e disegnare, divise fra tre metodi del ciclo di vita: ogni metodo
 * contiene un pezzo di entrambe. È il difetto delle classi che gli hook hanno affrontato.
 */
export class Oscilloscopio extends PureComponent {
  constructor(props) {
    super(props);
    this.tela = createRef();
    this.fotogramma = null;
    this.ridimensiona = this.ridimensiona.bind(this);
    this.disegna = this.disegna.bind(this);
  }

  componentDidMount() {
    this.ridimensiona();
    window.addEventListener('resize', this.ridimensiona);
    if (this.props.attivo) this.disegna();
  }

  componentDidUpdate(precedenti) {
    if (this.props.attivo && !precedenti.attivo) this.disegna();
  }

  componentWillUnmount() {
    window.removeEventListener('resize', this.ridimensiona);
    cancelAnimationFrame(this.fotogramma);
  }

  ridimensiona() {
    const tela = this.tela.current;
    tela.width = tela.offsetWidth;
    tela.height = tela.offsetHeight;
    if (!this.props.attivo) this.traccia([128, 128], '#1a3a2a', 1);
  }

  disegna() {
    this.fotogramma = requestAnimationFrame(this.disegna);
    this.traccia(this.props.leggiOnda(), '#00ff88', 1.5, 4);
  }

  traccia(onda, colore, spessore, alone = 0) {
    const { width: w, height: h } = this.tela.current;
    const c = this.tela.current.getContext('2d');
    c.clearRect(0, 0, w, h);
    c.strokeStyle = colore;
    c.lineWidth = spessore;
    c.shadowColor = colore;
    c.shadowBlur = alone;
    c.beginPath();
    onda.forEach((v, i) => c.lineTo((i / (onda.length - 1)) * w, (v / 128) * (h / 2)));
    c.stroke();
  }

  render() {
    return (
      <div id="oscilloscope-container">
        <span className="canvas-label">Oscilloscope</span>
        <canvas id="oscilloscope" ref={this.tela} />
      </div>
    );
  }
}

export default connect(({ audio }) => ({ attivo: audio.attivo }))(Oscilloscopio);
