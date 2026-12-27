/*
 * Laboratorio 08 - Tree shaking su un grafo dato, e legami vivi
 *
 * Un grafo descrive moduli già analizzati, quindi non serve un parser:
 *
 *   {
 *     'ui.js': {
 *       effetti: false,                         // come sideEffects in package.json
 *       importa: ['model.js', 'config.js'],     // tutti i file citati in un import
 *       corpo:   [['config.js', 'GROUP_SIZE']], // nomi usati eseguendo il modulo
 *       esporta: {                              // per ogni nome, ciò che usa
 *         init: [['model.js', 'default']]
 *       }
 *     }
 *   }
 *
 * Un riferimento è una coppia [file, nome]. Il nome '*' indica tutte le
 * esportazioni di quel file (per esempio un namespace passato a una funzione).
 * Un'esportazione può riferirsi anche a un nome dello stesso file.
 * `effetti` assente vale true: in mancanza di garanzie il modulo si conserva.
 */

/*
 * Esercizio 1 - analizza(grafo, ingresso)
 *
 * Restituisce { inclusi, vive, rimosse }:
 *   inclusi   file da mettere nel bundle, in ordine alfabetico
 *   vive      { file: [nomi usati, in ordine alfabetico] } per i file inclusi
 *   rimosse   { file: [nomi esportati ma non usati] } per i file inclusi
 *
 * Regole:
 * - l'ingresso è sempre incluso e le sue esportazioni non contano come usate;
 * - includere un modulo rende vivi i riferimenti del suo `corpo` e include i
 *   moduli in `importa` che possono avere effetti;
 * - un modulo con effetti: false si include solo se serve una sua esportazione;
 *   se non serve, viene saltato insieme a ciò che importa;
 * - usare un'esportazione rende vivi i suoi riferimenti;
 * - un riferimento a un nome inesistente è un Error con file e nome; lo stesso
 *   vale per un file inesistente;
 * - i cicli sono ammessi.
 */
export function analizza(grafo, ingresso) {
  throw new Error('Esercizio 1 da completare');
}

/*
 * Esercizio 2 - creaRegistro(moduli)
 *
 * Un piccolo runtime con legami vivi. `moduli` associa a ogni nome una funzione
 * (esporta, importa) => void. Per esempio:
 *
 *   {
 *     contatore(esporta) {
 *       let n = 0;
 *       esporta({ n: () => n, incrementa: () => incrementa });
 *       function incrementa() { n++; }
 *     }
 *   }
 *
 * `esporta` riceve lettori, non valori. creaRegistro restituisce
 * importa(nome) -> namespace.
 *
 * - Leggere una proprietà del namespace chiama il lettore: il valore è attuale.
 * - Le proprietà sono enumerabili e in sola lettura: assegnare lancia TypeError.
 * - Il namespace ha prototipo null; nomi non esportati valgono undefined.
 * - Ogni modulo viene eseguito una volta, al primo importa.
 * - Con un ciclo si riceve il namespace già creato, anche se ancora incompleto.
 * - Importare un nome sconosciuto è un Error che lo contiene.
 */
export function creaRegistro(moduli) {
  throw new Error('Esercizio 2 da completare');
}
