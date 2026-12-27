/*
  Laboratorio 15 - Uno store esterno, un selettore e una gara.

  React legge una sorgente esterna attraverso due funzioni:
    iscrivi(ascoltatore) -> funzione che disiscrive
    istantanea()         -> valore corrente, confrontato con Object.is
  Se due letture senza cambiamenti in mezzo danno oggetti diversi, React conclude che
  la sorgente cambia di continuo. Le prove lo imitano con un piccolo osservatore.
*/

/**
 * Esercizio 1. Crea uno store: { istantanea, iscrivi, pubblica }.
 * - pubblica(modifica) riceve un oggetto con i soli campi da cambiare e lo fonde in
 *   un'istantanea NUOVA. Quella vecchia non si tocca: qualcuno può averla ancora.
 * - Se nessun campo cambia (Object.is), l'istantanea resta la stessa e nessuno è avvisato.
 * - Ogni iscrizione è indipendente: la stessa funzione iscritta due volte è avvisata due
 *   volte, e disiscriverne una lascia l'altra. Disiscriversi due volte non ha effetto.
 * - Chi viene disiscritto durante un avviso, e non è ancora stato chiamato, non va chiamato.
 * - Le funzioni devono funzionare anche staccate dall'oggetto: const { iscrivi } = store.
 */
export function creaStore(iniziale) {
  // DA COMPLETARE
  return {
    istantanea: () => ({ ...iniziale }),
    iscrivi: () => () => {},
    pubblica: () => {},
  };
}

/**
 * Esercizio 2. Vista su una parte dello store: { istantanea, iscrivi }.
 * - istantanea() restituisce selettore(statoCorrente), ma se il risultato nuovo è `uguale`
 *   a quello precedente restituisce il precedente, con la stessa identità.
 * - A parità di istantanea dello store il selettore non viene rieseguito.
 * - iscrivi(ascoltatore) avvisa solo quando il valore selezionato cambia davvero rispetto
 *   al momento dell'iscrizione o all'ultimo avviso.
 */
export function seleziona(store, selettore, uguale = Object.is) {
  // DA COMPLETARE
  return {
    istantanea: () => selettore(store.istantanea()),
    iscrivi: store.iscrivi,
  };
}

/**
 * Esercizio 3. Avvia e ferma con un'attesa in mezzo.
 * risveglia() restituisce una promessa, come AudioContext.resume(). parti() e smetti() sono
 * sincrone. Restituisce { avvia, ferma }.
 * - avvia() attende risveglia() e poi chiama parti(), ma solo se nel frattempo nessuno ha
 *   fermato. Se è già avviato, o si sta avviando, non fa niente.
 * - ferma() chiama smetti() solo se parti() è stata chiamata.
 * - Con avvia, ferma, avvia durante la stessa attesa, parti() viene chiamata una volta.
 * - Se risveglia() fallisce, avvia() propaga l'errore e si può riprovare. Il fallimento di
 *   un tentativo superato non deve disturbare quello in corso.
 */
export function creaInterruttore(risveglia, parti, smetti) {
  // DA COMPLETARE
  return {
    avvia: async () => { await risveglia(); parti(); },
    ferma: () => smetti(),
  };
}
