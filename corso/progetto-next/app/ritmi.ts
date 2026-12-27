import { MODELLI } from '../src/dominio/brano.ts';

/* L'indirizzo si ricava dal nome: un modello nuovo ha la sua pagina senza un secondo elenco da aggiornare. */
export const RITMI = MODELLI.map(({ nome, brano }) => ({
  slug: nome.toLowerCase().replaceAll(' ', '-'), nome, brano,
}));
