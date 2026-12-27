/*
  Laboratorio 14 - Riduttore, storia e fusione dei gesti.

  Il brano è un dato semplice:
    { bpm: 120, tracce: [{ voce: 'kick', passi: [0, 1, 2, 0], volume: 0.8 }, ...] }
  I passi valgono 0 (spento), 1 (acceso) o 2 (accentato).

  Le azioni sul brano:
    { tipo: 'passo/cicla', voce, passo }      0 -> 1 -> 2 -> 0
    { tipo: 'traccia/volume', voce, volume }  limitato fra 0 e 1
    { tipo: 'brano/bpm', bpm }                arrotondato e limitato fra 60 e 200
    { tipo: 'brano/carica', brano }

  Nessuna funzione può modificare ciò che riceve: le prove passano oggetti congelati.
*/

export const PROFONDITA = 50;

/**
 * Esercizio 1. Restituisce il brano dopo l'azione.
 * - Le tracce non toccate restano gli stessi oggetti.
 * - Se l'azione non cambia nulla (volume identico, bpm già al limite, voce o passo
 *   inesistente) restituisce lo stesso brano ricevuto, non una copia uguale.
 * - Un tipo sconosciuto lancia un errore: qui non c'è un compilatore che lo segnali.
 */
export function riduci(brano, azione) {
  // DA COMPLETARE
  return { ...brano };
}

/** La storia iniziale. `gesto` è la chiave della modifica continua in corso, o null. */
export const nuovaStoria = (presente) => ({ passato: [], presente, futuro: [], gesto: null });

/**
 * Esercizio 2. Storia con { tipo: 'annulla' } e { tipo: 'ripeti' }.
 * - Senza niente da annullare o ripetere restituisce la stessa storia.
 * - Un'azione che non cambia il brano non crea una voce.
 * - Una modifica nuova cancella il futuro.
 * - Il passato non supera PROFONDITA voci: si perdono le più vecchie.
 *
 * Esercizio 3. Fusione dei gesti.
 * - Modifiche consecutive dello stesso cursore (bpm, oppure volume della stessa voce)
 *   valgono una voce sola: annulla torna al valore di prima del trascinamento.
 * - { tipo: 'gesto/fine' } chiude il gesto: il trascinamento successivo dello stesso
 *   cursore apre una voce nuova. Se non c'è un gesto aperto restituisce la stessa storia.
 * - Annulla e ripeti chiudono il gesto.
 */
export function riduciStoria(storia, azione) {
  // DA COMPLETARE
  return { ...storia, presente: riduci(storia.presente, azione) };
}
