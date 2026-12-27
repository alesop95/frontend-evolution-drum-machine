/*
  Laboratorio 27 - L'elemento e l'orologio.

  I tre meccanismi del ponte E, senza DOM e senza audio. EventTarget, Event, CustomEvent e
  AbortController esistono anche in Node, con lo stesso comportamento che hanno nel browser.
*/

/**
 * Esercizio 1. Il modello che annuncia i propri cambiamenti.
 *
 * - `new StatoPassi(n)` parte con n passi spenti (16 se n manca) e bpm 120.
 * - `passi` si legge come array di booleani; modificarlo non deve cambiare lo stato.
 * - `inverti(i)` cambia il passo i, restituisce il nuovo valore e annuncia un CustomEvent
 *   'cambio' con detail { passo: i, acceso }. Se il passo non esiste lancia RangeError.
 * - `bpm` si legge e si assegna. L'assegnazione annuncia 'cambio' con detail { bpm },
 *   solo se il valore è diverso da prima.
 * - Chi ascolta 'cambio' deve trovare lo stato già aggiornato.
 * - Nessun campo deve essere raggiungibile da fuori.
 */
export class StatoPassi extends EventTarget {
  // DA COMPLETARE
  get passi() { return []; }
  get bpm() { return 0; }
  set bpm(valore) {}
  inverti(i) { return false; }
}

/**
 * Esercizio 2. Un componente che si collega e si scollega, come un elemento personalizzato.
 *
 * Il costruttore riceve { stato, bottone, documento, disegna }: i primi tre sono EventTarget,
 * `disegna` è una funzione. Da scollegata la vista non deve reagire a nulla.
 *
 * `collega()`:
 * - chiama disegna() una volta, perché lo stato può essere cambiato nel frattempo;
 * - a ogni 'cambio' di stato chiama disegna();
 * - a ogni 'click' di bottone chiama stato.inverti(0);
 * - a ogni 'keydown' di documento con evento.key uguale a 'm' chiama stato.inverti(1).
 * `scollega()` toglie tutto. Le due funzioni si alternano quante volte si vuole; un secondo
 * `collega()` di fila non deve raddoppiare gli ascoltatori, e `scollega()` a vuoto non fa danni.
 */
export class Vista {
  constructor({ stato, bottone, documento, disegna }) {
    // DA COMPLETARE
  }
  collega() {
    // DA COMPLETARE
  }
  scollega() {
    // DA COMPLETARE
  }
}

export const PASSI = 16;

/**
 * Esercizio 3. Il pianificatore puro.
 *
 * `cursore` è { passo, tempo, bpm, fino }: il prossimo passo da consegnare, il suo istante in
 * secondi, il bpm con cui quell'istante è stato calcolato, la fine dell'ultima finestra (tutto ciò
 * che viene prima di `fino` è già stato consegnato). Un passo dura 60 / bpm secondi.
 *
 * Restituisce { colpi: [{ passo, tempo }], cursore } senza modificare gli argomenti:
 * - consegna i passi con tempo < adesso + finestra; quello esattamente sul confine tocca alla
 *   finestra seguente;
 * - se bpm è diverso da cursore.bpm, l'attesa che resta dopo `fino` si scala nella proporzione dei
 *   due tempi: a metà passo si resta a metà passo;
 * - i passi già scaduti (tempo < adesso) non si consegnano, ma la griglia e la numerazione
 *   proseguono come se fossero suonati;
 * - le finestre non arretrano: `fino` non diminuisce mai.
 */
export function pianifica(cursore, { adesso, finestra, bpm }) {
  // DA COMPLETARE
  return { colpi: [], cursore };
}
