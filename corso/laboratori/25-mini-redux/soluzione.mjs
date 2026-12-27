/* Laboratorio 25 - soluzione */

export function createStore(riduttore, statoIniziale, potenziatore) {
  if (typeof statoIniziale === 'function' && potenziatore === undefined) {
    return createStore(riduttore, undefined, statoIniziale);
  }
  if (potenziatore) return potenziatore(createStore)(riduttore, statoIniziale);

  let stato = statoIniziale;
  let iscritti = [];
  let riducendo = false;

  function dispatch(azione) {
    if (typeof azione?.type !== 'string') throw new Error('Un\'azione deve avere un type di tipo stringa');
    if (riducendo) throw new Error('Un riduttore non può inviare azioni');
    riducendo = true;
    try {
      stato = riduttore(stato, azione);
    } finally {
      riducendo = false; // anche se il riduttore lancia, altrimenti il negozio resta bloccato
    }
    // subscribe e l'annullamento sostituiscono l'array: questo ciclo continua su quello di partenza.
    iscritti.forEach(({ f }) => f());
    return azione;
  }

  function subscribe(f) {
    const voce = { f }; // un oggetto per iscrizione: la stessa funzione può iscriversi due volte
    iscritti = [...iscritti, voce];
    return () => { iscritti = iscritti.filter((v) => v !== voce); };
  }

  dispatch({ type: '@@mini-redux/INIZIO' });
  return { getState: () => stato, dispatch, subscribe };
}

export function combineReducers(riduttori) {
  const voci = Object.entries(riduttori);
  return (stato = {}, azione) => {
    const nuovo = {};
    let cambiato = false;
    for (const [chiave, riduttore] of voci) {
      nuovo[chiave] = riduttore(stato[chiave], azione);
      if (nuovo[chiave] === undefined) {
        throw new Error(`Il riduttore "${chiave}" ha restituito undefined per ${azione.type}`);
      }
      cambiato ||= nuovo[chiave] !== stato[chiave];
    }
    return cambiato ? nuovo : stato;
  };
}

export function applyMiddleware(...middleware) {
  return (crea) => (riduttore, statoIniziale) => {
    const negozio = crea(riduttore, statoIniziale);
    let dispatch = () => {
      throw new Error('La catena dei middleware è ancora in costruzione');
    };
    // La freccia legge la variabile a ogni chiamata, quindi troverà la catena finita.
    const store = { getState: negozio.getState, dispatch: (azione) => dispatch(azione) };
    const anelli = middleware.map((m) => m(store));
    dispatch = anelli.reduceRight((next, anello) => anello(next), negozio.dispatch);
    return { ...negozio, dispatch };
  };
}
