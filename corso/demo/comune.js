// Aiuti condivisi dalle dimostrazioni. Script classico: espone window.DemoCorso.
(function () {
  'use strict';
  var SVG = 'http://www.w3.org/2000/svg';
  var contatore = 0;

  function riempi(nodo, attributi, figli) {
    Object.keys(attributi || {}).forEach(function (k) {
      if (k.slice(0, 2) === 'on') nodo.addEventListener(k.slice(2), attributi[k]);
      else if (attributi[k] === true) nodo.setAttribute(k, '');
      else if (attributi[k] !== false && attributi[k] != null) nodo.setAttribute(k, attributi[k]);
    });
    nodo.append.apply(nodo, [].concat(figli == null ? [] : figli));
    return nodo;
  }
  function el(nome, attributi, figli) { return riempi(document.createElement(nome), attributi, figli); }
  function svg(nome, attributi, figli) { return riempi(document.createElementNS(SVG, nome), attributi, figli); }

  /** Cursore con etichetta e valore leggibile. `mostra` traduce il numero in testo con unità. */
  function cursore(o) {
    var id = 'demo-' + (++contatore);
    var uscita = el('output', { for: id });
    var campo = el('input', { type: 'range', id: id, min: o.min, max: o.max, step: o.passo || 1, value: o.valore });
    function aggiorna() {
      var testo = o.mostra(Number(campo.value));
      uscita.textContent = testo;
      campo.setAttribute('aria-valuetext', testo);
    }
    campo.addEventListener('input', function () { aggiorna(); if (o.cambia) o.cambia(); });
    aggiorna();
    return {
      nodo: el('div', { class: 'demo-campo' }, [el('label', { for: id }, [o.nome, uscita]), campo]),
      get valore() { return Number(campo.value); },
    };
  }

  /** Gruppo di scelte esclusive: voci = [[valore, etichetta], ...]. */
  function scelta(o) {
    var nome = 'demo-' + (++contatore);
    var nodo = el('fieldset', { class: 'demo-scelta' }, [el('legend', {}, o.nome)].concat(o.voci.map(function (v) {
      return el('label', {}, [el('input', { type: 'radio', name: nome, value: v[0], checked: v[0] === o.valore }), v[1]]);
    })));
    nodo.addEventListener('change', function () { if (o.cambia) o.cambia(); });
    return { nodo: nodo, get valore() { return nodo.querySelector('input:checked').value; } };
  }

  function bottone(testo, azione, principale) {
    return el('button', { type: 'button', class: principale ? 'principale' : null, onclick: azione }, testo);
  }

  /** Esegue `disegna(larghezza)` subito e a ogni cambio di larghezza del contenitore. */
  function seguiLarghezza(nodo, disegna) {
    var ultima = 0;
    new ResizeObserver(function () {
      var l = Math.round(nodo.clientWidth);
      if (l && l !== ultima) { ultima = l; disegna(l); }
    }).observe(nodo);
  }

  var contesto = null;
  /** Un solo AudioContext per pagina, creato al primo gesto dell'utente. */
  function audio() {
    if (!contesto) contesto = new (window.AudioContext || window.webkitAudioContext)();
    return contesto.resume().then(function () { return contesto; });
  }

  function monta(nome, costruisci) {
    document.querySelectorAll('[data-demo="' + nome + '"]').forEach(function (radice) {
      radice.setAttribute('role', 'group');
      costruisci(radice);
    });
  }
  function titolo(radice, testo) {
    var id = 'demo-' + (++contatore);
    radice.setAttribute('aria-labelledby', id);
    return el('p', { class: 'demo-titolo', id: id }, testo);
  }
  function numero(n, cifre) { return n.toFixed(cifre || 0).replace('.', ','); }

  window.DemoCorso = {
    el: el, svg: svg, cursore: cursore, scelta: scelta, bottone: bottone, seguiLarghezza: seguiLarghezza,
    audio: audio, monta: monta, titolo: titolo, numero: numero,
  };
})();
