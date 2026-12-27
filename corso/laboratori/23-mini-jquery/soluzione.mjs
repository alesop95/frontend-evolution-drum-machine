/* Laboratorio 23 - Soluzione di riferimento */

export function creaDollaro(documento) {
  const dati = new WeakMap();

  function Collezione(elementi) {
    elementi.forEach((el, i) => { this[i] = el; });
    this.length = elementi.length;
  }

  function $(x) {
    if (x == null) return new Collezione([]);
    if (typeof x === 'string') return new Collezione([...documento.querySelectorAll(x)]);
    if (Array.isArray(x) || x instanceof Collezione) return new Collezione(Array.from(x));
    return new Collezione([x]);
  }

  $.fn = Collezione.prototype;

  Object.assign($.fn, {
    each(f) {
      for (let i = 0; i < this.length; i += 1) {
        if (f.call(this[i], i, this[i]) === false) break;
      }
      return this;
    },

    find(selettore) {
      // Due elementi della collezione possono contenere lo stesso discendente.
      const trovati = new Set();
      this.each((_, el) => { for (const d of el.querySelectorAll(selettore)) trovati.add(d); });
      return new Collezione([...trovati]);
    },

    addClass(nome) { return this.each((_, el) => { el.classList.add(nome); }); },
    removeClass(nome) { return this.each((_, el) => { el.classList.remove(nome); }); },

    toggleClass(nome, stato) {
      return this.each((_, el) => {
        const accendi = stato === undefined ? !el.classList.contains(nome) : stato;
        el.classList[accendi ? 'add' : 'remove'](nome);
      });
    },

    hasClass(nome) { return Array.from(this).some((el) => el.classList.contains(nome)); },

    text(valore) {
      if (valore === undefined) return this[0]?.textContent;
      return this.each((_, el) => { el.textContent = String(valore); });
    },

    data(chiave, valore) {
      if (valore === undefined) return this[0] && dati.get(this[0])?.get(chiave);
      return this.each((_, el) => {
        if (!dati.has(el)) dati.set(el, new Map());
        dati.get(el).set(chiave, valore);
      });
    },
  });

  return $;
}

export function aggiungiEventi($) {
  const registro = new WeakMap(); // elemento -> Map(tipo -> gestori)

  const dividi = (tipo) => {
    const punto = tipo.indexOf('.');
    return punto < 0 ? [tipo, ''] : [tipo.slice(0, punto), tipo.slice(punto + 1)];
  };

  function smista(elemento, gestori, evento) {
    // La coda si compone prima di eseguire: un off durante l'evento non la tocca.
    const coda = [];
    for (let nodo = evento.target; nodo && nodo !== elemento; nodo = nodo.parentNode) {
      const adatti = gestori.filter((g) => g.selettore && nodo.matches(g.selettore));
      if (adatti.length) coda.push([nodo, adatti]);
    }
    coda.push([elemento, gestori.filter((g) => !g.selettore)]);

    for (const [nodo, adatti] of coda) {
      for (const g of adatti) g.f.call(nodo, evento);
      if (evento.cancelBubble) return;
    }
  }

  $.fn.on = function on(tipo, selettore, f) {
    const [evento, spazio] = dividi(tipo);
    const gestore = f ? { spazio, selettore, f } : { spazio, selettore: null, f: selettore };
    return this.each(function registra() {
      if (!registro.has(this)) registro.set(this, new Map());
      const tipi = registro.get(this);
      if (!tipi.has(evento)) {
        tipi.set(evento, []);
        this.addEventListener(evento, (e) => smista(this, tipi.get(evento), e));
      }
      tipi.get(evento).push(gestore);
    });
  };

  $.fn.off = function off(tipo) {
    const [evento, spazio] = dividi(tipo);
    return this.each(function togli() {
      const tipi = registro.get(this);
      if (!tipi) return;
      for (const [nome, gestori] of tipi) {
        if (evento && evento !== nome) continue;
        tipi.set(nome, gestori.filter((g) => spazio && g.spazio !== spazio));
      }
    });
  };
}
