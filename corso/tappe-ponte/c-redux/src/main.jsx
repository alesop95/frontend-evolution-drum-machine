import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import creaMotore from './audio.js';
import App from './componenti/App.jsx';
import { BarraStato } from './componenti/BarraStato.jsx';
import { Canale } from './componenti/Canale.jsx';
import { Contatore } from './componenti/Contatore.jsx';
import { Controlli } from './componenti/Controlli.jsx';
import { Passo } from './componenti/Passo.jsx';
import creaNegozio from './negozio.js';

const motore = creaMotore();
const negozio = creaNegozio(motore);

createRoot(document.getElementById('drum-machine')).render(
  <Provider store={negozio}>
    <App leggiOnda={motore.leggiOnda} />
  </Provider>,
);

// Per gli esperimenti del modulo 25, dalla console. In un prodotto non ci sarebbe.
window.macchina = { negozio, classi: { BarraStato, Canale, Contatore, Controlli, Passo } };
