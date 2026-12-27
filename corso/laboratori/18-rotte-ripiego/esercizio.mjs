/*
 * Laboratorio 18 - Rotte con parametri e ripiego del server.
 * Esercizio: completa i corpi segnati con TODO. Niente DOM e niente rete.
 */

/**
 * Esercizio 1. Il confronto che un router fa a ogni cambio di indirizzo.
 *
 * rotte:    [{ nome: 'ritmo', modello: '/ritmi/:id' }, ...]
 * percorso: il pathname, già senza query e senza frammento
 *
 * Restituisce { nome, parametri } oppure null.
 * - Un segmento ':x' accetta un solo segmento non vuoto e ne salva il valore decodificato
 *   con decodeURIComponent. Se la decodifica lancia, la rotta non combacia.
 * - Gli altri segmenti devono essere identici, maiuscole comprese.
 * - Una sola barra finale è tollerata: '/ritmi/7/' vale '/ritmi/7'.
 * - Vince la rotta più specifica, qualunque sia l'ordine dell'elenco: al primo segmento in
 *   cui due modelli differiscono, il testo fisso batte il parametro.
 */
export function trovaRotta(rotte, percorso) {
  // TODO
}

/**
 * Esercizio 2. Che cosa risponde il server che serve sia l'API sia la SPA.
 *
 * richiesta:       { metodo, percorso, accept }
 * esisteFile(p):   true se nella cartella della build c'è un file con quel percorso
 *
 * Nell'ordine:
 * - '/api' e tutto ciò che sta sotto '/api/': { tipo: 'api' }. Sarà l'API a rispondere 404
 *   in JSON, se serve. '/apicoltura' non è l'API.
 * - metodo diverso da GET e HEAD: { tipo: 'errore', stato: 405 }.
 * - file esistente (la radice '/' non è un file):
 *   { tipo: 'file', percorso, cache }, dove cache vale 'public, max-age=31536000, immutable'
 *   sotto '/assets/', che contiene nomi con impronta, e 'no-cache' altrove.
 * - file mancante sotto '/assets/': { tipo: 'errore', stato: 404 }.
 * - accept non contiene il tipo text/html: { tipo: 'errore', stato: 404 }.
 * - altrimenti { tipo: 'ripiego', percorso: '/index.html', cache: 'no-cache' }.
 */
export function decidi(richiesta, esisteFile) {
  // TODO
}

/**
 * Esercizio 3. Il clic su un collegamento: lo gestisce il router o il browser?
 *
 * clic:         { pulsante, ctrl, meta, shift, alt, annullato }
 * collegamento: { href, target, download }  (href può essere relativo)
 * posizione:    indirizzo completo della pagina corrente
 *
 * Restituisce true solo se il router deve chiamare preventDefault e pushState. Lascia al
 * browser: clic già annullati, pulsanti diversi dal principale (0), tasti modificatori,
 * download, target diversi da '_self', altre origini, indirizzi dell'API, frammenti
 * nella pagina corrente.
 */
export function vaIntercettato(clic, collegamento, posizione) {
  // TODO
}
