/* Laboratorio 15 - soluzione */

export function creaStore(iniziale) {
  let corrente = iniziale;
  // Un oggetto per iscrizione, non la funzione: due iscrizioni uguali restano distinte.
  const iscrizioni = new Set();
  return {
    istantanea: () => corrente,
    iscrivi: (ascoltatore) => {
      const iscrizione = { ascoltatore };
      iscrizioni.add(iscrizione);
      return () => { iscrizioni.delete(iscrizione); };
    },
    pubblica: (modifica) => {
      if (Object.keys(modifica).every((k) => Object.is(modifica[k], corrente[k]))) return;
      corrente = { ...corrente, ...modifica };
      // Un Set si può modificare mentre lo si percorre: gli elementi tolti non vengono visitati.
      for (const { ascoltatore } of iscrizioni) ascoltatore();
    },
  };
}

export function seleziona(store, selettore, uguale = Object.is) {
  let vista = null;
  const istantanea = () => {
    const stato = store.istantanea();
    if (vista && vista.stato === stato) return vista.valore;
    const nuovo = selettore(stato);
    vista = { stato, valore: vista && uguale(vista.valore, nuovo) ? vista.valore : nuovo };
    return vista.valore;
  };
  return {
    istantanea,
    iscrivi: (ascoltatore) => {
      let visto = istantanea();
      return store.iscrivi(() => {
        const nuovo = istantanea();
        if (Object.is(nuovo, visto)) return;
        visto = nuovo;
        ascoltatore();
      });
    },
  };
}

export function creaInterruttore(risveglia, parti, smetti) {
  // Il tentativo corrente è un oggetto: chi torna dall'attesa controlla di essere ancora lui.
  let tentativo = null;
  return {
    avvia: async () => {
      if (tentativo) return;
      const mio = { partito: false };
      tentativo = mio;
      try {
        await risveglia();
      } catch (errore) {
        if (tentativo === mio) tentativo = null;
        throw errore;
      }
      if (tentativo !== mio) return;
      mio.partito = true;
      parti();
    },
    ferma: () => {
      if (tentativo?.partito) smetti();
      tentativo = null;
    },
  };
}
