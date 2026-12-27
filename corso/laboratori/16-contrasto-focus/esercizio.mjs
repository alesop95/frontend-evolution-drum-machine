/*
  Laboratorio 16 - Contrasto WCAG e focus itinerante.

  La formula, dalla definizione di "relative luminance" di WCAG 2.2:
  1. ogni canale a 8 bit si divide per 255;
  2. si toglie la codifica sRGB: c / 12.92 se c <= 0.04045,
     altrimenti ((c + 0.055) / 1.055) elevato a 2.4;
  3. L = 0.2126 R + 0.7152 G + 0.0722 B.
  Il rapporto è (Lchiaro + 0.05) / (Lscuro + 0.05).
*/

/** Esercizio 1. Luminanza relativa, da 0 a 1, di '#RRGGBB' o '#RGB', maiuscolo o minuscolo. */
export function luminanza(colore) {
  // DA COMPLETARE
  return NaN;
}

/** Esercizio 1. Rapporto di contrasto, da 1 a 21. L'ordine dei due colori non conta. */
export function contrasto(a, b) {
  // DA COMPLETARE
  return NaN;
}

/**
 * Esercizio 2. Verifica una lista di coppie { nome, primo, sfondo, soglia } e restituisce
 * quelle che non passano: { nome, rapporto, soglia }.
 * Il confronto usa il valore pieno, `rapporto` è TRONCATO a due decimali: arrotondare
 * mostrerebbe "3" accanto a un colore che non arriva a 3.
 */
export function insufficienti(coppie) {
  // DA COMPLETARE
  return [];
}

/**
 * Esercizio 3. Cella che riceve il focus dopo un tasto, o null se il tasto non riguarda
 * la griglia (e quindi non va bloccato con preventDefault).
 * tasto è { key, ctrlKey }. Ai bordi ci si ferma, restituendo la stessa posizione.
 *   frecce                una cella
 *   Home, End             inizio e fine della riga
 *   Ctrl+Home, Ctrl+End   prima e ultima cella della griglia
 * Ctrl con le frecce restituisce null.
 */
export function sposta({ riga, passo }, tasto, { righe, passi }) {
  // DA COMPLETARE
  return null;
}

/**
 * Esercizio 4. Matrice righe x passi di tabIndex: 0 su una sola cella, -1 sulle altre.
 * Se la cella corrente è fuori dalla griglia (una traccia è stata tolta) la fermata va
 * sulla cella valida più vicina: una griglia senza fermate è irraggiungibile da tastiera.
 */
export function indiciDiTab({ riga, passo }, { righe, passi }) {
  // DA COMPLETARE
  return Array.from({ length: righe }, () => Array(passi).fill(0));
}
