import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotoreAudio } from './audio/motore.ts';
import { creaBozza } from './dominio/archivio.ts';
import { BRANO_INIZIALE } from './dominio/brano.ts';
import { creaClienteQuery } from './rete/ganci.ts';
import { Pagina } from './ui/Pagina.tsx';
import './stile/macchina.css';
import './stile/app.css';

const radice = document.getElementById('radice');
if (!radice) throw new Error('Manca #radice in index.html');

/* Motore, bozza e cache nascono fuori dall'albero: vivono quanto la pagina, non quanto una vista. */
const bozza = creaBozza(BRANO_INIZIALE);
const motore = new MotoreAudio(bozza.leggi());
const cache = creaClienteQuery();

createRoot(radice).render(
  <StrictMode>
    <QueryClientProvider client={cache}>
      <Pagina motore={motore} bozza={bozza} />
    </QueryClientProvider>
  </StrictMode>,
);
