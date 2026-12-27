/* Laboratorio 24 - soluzione */

const corrisponde = (richiesto, trovato) => richiesto === undefined || richiesto === trovato;

export class Eventi {
  #ascolti = new Map();   // nome -> [{ fn, contesto }]
  #ascoltati = new Set(); // gli oggetti a cui questo si è iscritto

  on(nome, fn, contesto) {
    /* Si crea sempre una lista nuova: un avviso in corso continua a scorrere la vecchia. */
    this.#ascolti.set(nome, [...(this.#ascolti.get(nome) ?? []), { fn, contesto }]);
    return this;
  }

  off(nome, fn, contesto) {
    for (const [chiave, lista] of [...this.#ascolti]) {
      if (!corrisponde(nome, chiave)) continue;
      const restano = lista.filter((a) => !(corrisponde(fn, a.fn) && corrisponde(contesto, a.contesto)));
      if (restano.length) this.#ascolti.set(chiave, restano);
      else this.#ascolti.delete(chiave);
    }
    return this;
  }

  emetti(nome, ...argomenti) {
    for (const { fn, contesto } of this.#ascolti.get(nome) ?? []) fn.apply(contesto ?? this, argomenti);
    return this;
  }

  listenTo(altro, nome, fn) {
    altro.on(nome, fn, this);
    this.#ascoltati.add(altro);
    return this;
  }

  stopListening(altro, nome, fn) {
    for (const oggetto of altro ? [altro] : [...this.#ascoltati]) {
      /* Il contesto distingue i nostri ascolti da quelli di chi usa la stessa funzione. */
      oggetto.off(nome, fn, this);
      if (!oggetto.#haAscoltatore(this)) this.#ascoltati.delete(oggetto);
    }
    return this;
  }

  #haAscoltatore(chi) {
    return [...this.#ascolti.values()].some((lista) => lista.some((a) => a.contesto === chi));
  }
}

export class Modello extends Eventi {
  #attributi;
  #inCorso = false;
  #daAnnunciare = false;

  constructor(attributi = {}) {
    super();
    this.#attributi = new Map(Object.entries(attributi));
  }

  get(nome) {
    return this.#attributi.get(nome);
  }

  set(nome, valore) {
    const nuovi = typeof nome === 'object' ? Object.entries(nome) : [[nome, valore]];
    const cambiati = nuovi.filter(([k, v]) => !Object.is(this.#attributi.get(k), v));
    for (const [k, v] of cambiati) this.#attributi.set(k, v);
    if (cambiati.length) this.#daAnnunciare = true;

    const esterno = !this.#inCorso;
    this.#inCorso = true;
    try {
      for (const [k] of cambiati) this.emetti(`change:${k}`, this, this.get(k));
      while (esterno && this.#daAnnunciare) {
        this.#daAnnunciare = false;
        this.emetti('change', this);
      }
    } finally {
      if (esterno) this.#inCorso = this.#daAnnunciare = false;
    }
    return this;
  }
}
