/*
 * Conta le chiamate a render() durante un giro di sedici battiti, in tre allestimenti delle stesse
 * classi. Pagina di sviluppo: npm run dev, poi http://localhost:5313/misura.html. Non è in dist/.
 */
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { avanza, avvia, ferma } from './azioni/creatori.js';
import App from './componenti/App.jsx';
import { BarraStato } from './componenti/BarraStato.jsx';
import { Canale } from './componenti/Canale.jsx';
import { Contatore } from './componenti/Contatore.jsx';
import { Controlli } from './componenti/Controlli.jsx';
import { Passo } from './componenti/Passo.jsx';
import creaNegozio from './negozio.js';

const classi = { Passo, Canale, Controlli, Contatore, BarraStato };
const muto = { attiva: () => false, suona() {}, leggiOnda: () => [128, 128] };
let conteggi = {};

for (const [nome, Classe] of Object.entries(classi)) {
  const originale = Classe.prototype.render;
  Classe.prototype.render = function render() {
    conteggi[nome] = (conteggi[nome] ?? 0) + 1;
    return originale.call(this);
  };
}

// Senza connect: un punto solo legge lo stato e lo distribuisce a tutti a ogni azione.
function TuttoDallAlto({ stato: { ritmo, trasporto } }) {
  const { suona, passoAttivo, bpm } = trasporto;
  return (
    <>
      <Controlli muto={ritmo.muto} suona={suona} bpm={bpm} />
      <Contatore testo={String(passoAttivo)} />
      {ritmo.accesi.map((_, i) => <Canale key={i} indice={i} illuminato={suona && i === passoAttivo} />)}
      {ritmo.accesi.map((acceso, i) => <Passo key={i} indice={i} acceso={acceso} attivo={i === passoAttivo} />)}
      <BarraStato audioAttivo messaggio={`Playing at ${bpm} BPM`} />
    </>
  );
}

function prova(monta) {
  const negozio = creaNegozio(muto);
  const radice = createRoot(document.getElementById('banco'));
  const smetti = monta(radice, negozio);
  flushSync(() => { negozio.dispatch(avvia()); negozio.dispatch(avanza()); });
  conteggi = {};
  for (let i = 0; i < 16; i++) flushSync(() => negozio.dispatch(avanza()));
  const esito = { ...conteggi, totale: Object.values(conteggi).reduce((a, b) => a + b, 0) };
  negozio.dispatch(ferma());
  smetti?.();
  radice.unmount();
  return esito;
}

const conConnect = (radice, negozio) => {
  flushSync(() => radice.render(<Provider store={negozio}><App leggiOnda={muto.leggiOnda} /></Provider>));
};
const dallAlto = (radice, negozio) => {
  const disegna = () => flushSync(() => radice.render(<TuttoDallAlto stato={negozio.getState()} />));
  disegna();
  return negozio.subscribe(disegna);
};

const risultati = { 'connect': prova(conConnect), 'dall\'alto, PureComponent': prova(dallAlto) };
// È il segno con cui React riconosce PureComponent: spento, resta un Component qualunque.
for (const Classe of Object.values(classi)) Classe.prototype.isPureReactComponent = false;
risultati['dall\'alto, Component'] = prova(dallAlto);

document.getElementById('esito').textContent = JSON.stringify(risultati, null, 2);
