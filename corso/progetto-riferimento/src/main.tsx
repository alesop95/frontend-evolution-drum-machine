import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotoreAudio } from './audio/motore.ts';
import { caricaBrano } from './dominio/archivio.ts';
import { BRANO_INIZIALE } from './dominio/brano.ts';
import { leggiIndirizzo } from './dominio/indirizzo.ts';
import { App } from './ui/App.tsx';
import './stile/macchina.css';
import './stile/app.css';

const radice = document.getElementById('radice');
if (!radice) throw new Error('Manca #radice in index.html');

/*
 * Il motore nasce qui, fuori dall'albero: StrictMode può montare App due volte senza creare due
 * AudioContext, e una prova può passare ad App un motore con un contesto finto.
 */
const brano = caricaBrano() ?? BRANO_INIZIALE;
const motore = new MotoreAudio(brano);

createRoot(radice).render(
  <StrictMode>
    <App motore={motore} branoIniziale={brano} condiviso={leggiIndirizzo()} />
  </StrictMode>,
);
