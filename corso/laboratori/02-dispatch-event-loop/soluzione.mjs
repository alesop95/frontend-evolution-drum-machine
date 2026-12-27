/* Laboratorio 02 - soluzione */

export function nodo(nome, { classi = [], genitore = null } = {}) {
  return { nome, classi, genitore, ascoltatori: [] };
}

export function spedisci(bersaglio, tipo) {
  const percorso = [];
  for (let n = bersaglio; n; n = n.genitore) percorso.push(n);

  let fermato = false;
  const evento = {
    tipo,
    target: bersaglio,
    currentTarget: null,
    stopPropagation() { fermato = true; },
  };

  const visita = (nodi, inCattura) => {
    for (const n of nodi) {
      if (fermato) return;
      evento.currentTarget = n;
      // Copia della lista: chi registra o toglie ascoltatori durante la consegna
      // non altera il giro in corso. (Il DOM vero salta comunque i rimossi.)
      const daChiamare = n.ascoltatori.filter((a) => a.tipo === tipo && Boolean(a.cattura) === inCattura);
      for (const a of daChiamare) a.funzione(evento);
    }
  };

  visita([...percorso].reverse(), true);
  visita(percorso, false);
  evento.currentTarget = null;
}

export function delega(classe, azione) {
  return (evento) => {
    for (let n = evento.target; n && n !== evento.currentTarget; n = n.genitore) {
      if (n.classi.includes(classe)) {
        azione(n, evento);
        return;
      }
    }
  };
}

export function creaCiclo() {
  const codaTask = [];
  const codaMicrotask = [];
  let codaFrame = [];

  const svuotaMicrotask = () => {
    while (codaMicrotask.length > 0) codaMicrotask.shift()();
  };

  return {
    task(f) { codaTask.push(f); },
    microtask(f) { codaMicrotask.push(f); },
    frame(f) { codaFrame.push(f); },
    giro(conFrame) {
      const prossimo = codaTask.shift();
      if (prossimo) prossimo();
      svuotaMicrotask();
      if (!conFrame) return;
      const daEseguire = codaFrame;
      codaFrame = [];
      for (const f of daEseguire) {
        f();
        svuotaMicrotask();
      }
    },
  };
}
