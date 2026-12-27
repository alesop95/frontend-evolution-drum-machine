// Due alberi e le operazioni DOM che portano dal primo al secondo, con e senza chiavi stabili.
(function () {
  'use strict';
  var D = window.DemoCorso;
  var el = D.el;

  D.monta('riconciliazione', function (radice) {
    var INIZIALI = ['Kick', 'Snare', 'HiHat'];
    var ALTRI = ['Clap', 'Tom', 'Crash', 'Ride', 'Conga'];
    var MASSIMO = 6;
    var tracce, montati, prossimoNodo;
    var prima = el('ul'), dopo = el('ul'), operazioni = el('ol'), osserva = el('p', { role: 'status' });
    var modo = D.scelta({
      nome: 'Chiave usata per ogni traccia', valore: 'indice', cambia: ricomincia,
      voci: [['indice', 'posizione, key={i}'], ['stabile', 'identità, key={traccia.nome}']],
    });

    function crea(nome) {
      var n = prossimoNodo++;
      var testo = document.createTextNode(nome);
      var campo = el('input', { type: 'text', value: '', 'aria-label': 'Nota libera nel nodo ' + n, autocomplete: 'off' });
      var chiave = document.createTextNode('');
      return { n: n, testo: testo, campo: campo, chiave: chiave, li: el('li', {}, [testo, el('span', { class: 'nota' }, ['nodo ' + n + ', key ', chiave]), campo]) };
    }
    function chiaveDi(nome, i) { return modo.valore === 'indice' ? String(i) : nome; }
    function fotografa() {
      prima.replaceChildren.apply(prima, montati.map(function (m) {
        return el('li', {}, [m.nome, el('span', { class: 'nota' }, 'nodo ' + m.nodo.n + ', key ' + m.key),
          el('span', { class: 'nota' }, 'nota: ' + (m.nodo.campo.value || 'vuota'))]);
      }));
    }

    function ricomincia() {
      tracce = INIZIALI.slice();
      prossimoNodo = 1;
      montati = tracce.map(function (nome, i) {
        var nodo = crea(nome);
        nodo.campo.value = 'nota di ' + nome;
        nodo.chiave.data = chiaveDi(nome, i);
        return { key: chiaveDi(nome, i), nome: nome, nodo: nodo };
      });
      dopo.replaceChildren.apply(dopo, montati.map(function (m) { return m.nodo.li; }));
      fotografa();
      operazioni.replaceChildren(el('li', {}, 'Nessuna: i due alberi coincidono.'));
      osserva.textContent = 'Ogni nodo contiene un campo con una nota, stato del DOM che React non conosce. Cambia la lista e guarda dove finiscono le note.';
      aggiornaPulsanti();
    }

    /**
     * Confronto dei figli come lo fa React: si cerca il vecchio nodo con la stessa chiave; si sposta
     * solo se la sua vecchia posizione precede l'ultima già sistemata. Nel commit le rimozioni
     * vengono prima, poi gli inserimenti in ordine.
     */
    function riconcilia(nuove) {
      fotografa();
      var registro = [], vecchi = new Map(), ultima = 0, spostati = 0, creati = 0, riscritti = 0;
      montati.forEach(function (m, i) { vecchi.set(m.key, { m: m, i: i }); });
      var futuri = nuove.map(function (nome, i) {
        var key = chiaveDi(nome, i), v = vecchi.get(key);
        if (!v) { creati += 1; return { key: key, nome: nome, nodo: crea(nome), piazza: 'nuovo' }; }
        vecchi.delete(key);
        var piazza = v.i < ultima ? 'sposta' : null;
        if (!piazza) ultima = v.i;
        return { key: key, nome: nome, nodo: v.m.nodo, piazza: piazza, vecchioNome: v.m.nome };
      });
      var rimossi = vecchi.size;
      vecchi.forEach(function (v) {
        dopo.removeChild(v.m.nodo.li);
        registro.push('removeChild(nodo ' + v.m.nodo.n + ')');
      });
      futuri.forEach(function (f, i) {
        if (f.piazza) {
          var ancora = futuri.slice(i + 1).filter(function (x) { return !x.piazza; })[0];
          if (f.piazza === 'nuovo') registro.push('createElement("li"), diventa il nodo ' + f.nodo.n + ' con testo "' + f.nome + '"');
          else spostati += 1;
          if (ancora) { dopo.insertBefore(f.nodo.li, ancora.nodo.li); registro.push('insertBefore(nodo ' + f.nodo.n + ', nodo ' + ancora.nodo.n + ')'); }
          else { dopo.appendChild(f.nodo.li); registro.push('appendChild(nodo ' + f.nodo.n + ')'); }
        }
        if (f.vecchioNome !== undefined && f.vecchioNome !== f.nome) {
          f.nodo.testo.data = f.nome;
          riscritti += 1;
          registro.push('testo del nodo ' + f.nodo.n + ': "' + f.vecchioNome + '" diventa "' + f.nome + '"');
        }
        f.nodo.chiave.data = f.key;
      });
      montati = futuri;
      tracce = nuove;
      operazioni.replaceChildren.apply(operazioni, (registro.length ? registro : ['Nessuna operazione.']).map(function (r) { return el('li', {}, r); }));
      var conto = 'Nodi creati: ' + creati + ', rimossi: ' + rimossi + ', spostati: ' + spostati + ', testi riscritti: ' + riscritti + '. ';
      osserva.textContent = conto + (modo.valore === 'stabile'
        ? 'La chiave segue la traccia: ogni nodo conserva il proprio nome e la propria nota, anche quando cambia posto.'
        : riscritti
          ? 'La chiave segue la posizione: i nodi restano fermi e React ne riscrive il testo. Le note, che stanno nel DOM, non seguono la traccia: ora sono accanto al nome sbagliato.'
          : 'Qui le posizioni delle tracce esistenti non cambiano, quindi la chiave per indice dà lo stesso risultato di quella stabile.');
      aggiornaPulsanti();
    }

    function nuova() { return ALTRI.filter(function (a) { return tracce.indexOf(a) < 0; })[0]; }
    var testa = D.bottone('Aggiungi in testa', function () { riconcilia([nuova()].concat(tracce)); });
    var coda = D.bottone('Aggiungi in coda', function () { riconcilia(tracce.concat(nuova())); });
    var togli = D.bottone('Togli la prima', function () { riconcilia(tracce.slice(1)); });
    var ultimaInTesta = D.bottone("Porta l'ultima in testa", function () { riconcilia(tracce.slice(-1).concat(tracce.slice(0, -1))); });
    var inverti = D.bottone("Inverti l'ordine", function () { riconcilia(tracce.slice().reverse()); });
    var azzera = D.bottone('Ricomincia', ricomincia);
    // aria-disabled e non disabled: il pulsante appena premuto non perde il fuoco.
    function abilita(b, si) { b.setAttribute('aria-disabled', String(!si)); }
    function aggiornaPulsanti() {
      abilita(testa, tracce.length < MASSIMO); abilita(coda, tracce.length < MASSIMO);
      abilita(togli, tracce.length > 0); abilita(ultimaInTesta, tracce.length > 1); abilita(inverti, tracce.length > 1);
    }
    var azioni = el('div', { class: 'demo-azioni' }, [testa, coda, togli, ultimaInTesta, inverti, azzera]);
    azioni.addEventListener('click', function (e) {
      var b = e.target.closest('[aria-disabled="true"]');
      if (!b) return;
      e.stopPropagation();
      osserva.textContent = tracce.length >= MASSIMO ? 'La dimostrazione si ferma a ' + MASSIMO + ' tracce.' : 'Servono più tracce per questa operazione.';
    }, true);

    radice.append(
      D.titolo(radice, 'Riconciliazione di una lista'),
      el('p', {}, 'Scegli la chiave, poi cambia la lista. Le operazioni elencate sono eseguite davvero sulla lista di destra; puoi anche scrivere nei campi. Prova "Aggiungi in testa" con le due chiavi.'),
      modo.nodo, azioni, osserva,
      el('div', { class: 'demo-alberi' }, [
        el('div', {}, [el('p', { class: 'demo-titolo' }, 'Prima'), prima]),
        el('div', {}, [el('p', { class: 'demo-titolo' }, 'Dopo'), dopo]),
      ]),
      el('p', { class: 'demo-titolo' }, 'Operazioni DOM, in ordine'),
      operazioni,
      el('p', { class: 'nota' }, "Riproduce il confronto dei figli di React su una lista piatta di elementi dello stesso tipo. L'ordine esatto delle chiamate è un dettaglio interno della libreria e può cambiare fra versioni.")
    );
    ricomincia();
  });
})();
