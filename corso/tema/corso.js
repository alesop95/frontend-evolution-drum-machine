// Comportamenti comuni delle pagine del corso. Script classico: deve funzionare da file://.
(function () {
  'use strict';
  var CHIAVE = 'corso-frontend:completati';
  var $ = function (id) { return document.getElementById(id); };

  // Indice del corso su schermo stretto.
  var apri = $('apri-indice');
  var indice = $('indice-corso');
  function mostraIndice(aperto) {
    indice.classList.toggle('aperto', aperto);
    apri.setAttribute('aria-expanded', String(aperto));
  }
  apri.addEventListener('click', function () {
    var aperto = apri.getAttribute('aria-expanded') !== 'true';
    mostraIndice(aperto);
    if (aperto) window.scrollTo(0, 0);
  });
  indice.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !e.defaultPrevented && indice.classList.contains('aperto')) {
      mostraIndice(false);
      apri.focus();
    }
  });
  // Nella barra laterale il modulo aperto deve essere in vista anche se è fra gli ultimi.
  var attuale = indice.querySelector('#elenco-moduli [aria-current]');
  if (attuale) indice.scrollTop = Math.max(0, attuale.offsetTop - indice.clientHeight / 2);
  var pagina = document.querySelector('.indice-pagina details');
  if (pagina && window.matchMedia('(max-width: 78rem)').matches) pagina.open = false;

  // Moduli completati. In navigazione privata o con i dati bloccati localStorage lancia un errore.
  function leggi() {
    try {
      var v = JSON.parse(localStorage.getItem(CHIAVE));
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function scrivi(lista) {
    try { localStorage.setItem(CHIAVE, JSON.stringify(lista)); return true; } catch (e) { return false; }
  }
  var completati = leggi();
  var bottone = $('completa');
  function segna() {
    document.querySelectorAll('li[data-modulo]').forEach(function (li) {
      var vecchio = li.querySelector('.fatto');
      if (vecchio) vecchio.remove();
      if (completati.indexOf(Number(li.dataset.modulo)) < 0) return;
      var s = document.createElement('span');
      s.className = 'fatto';
      s.textContent = 'completato';
      (li.querySelector('a > span:last-child') || li.querySelector('.nota')).append(' ', s);
    });
    if (bottone) {
      var fatto = completati.indexOf(Number(bottone.dataset.modulo)) >= 0;
      bottone.textContent = fatto ? 'Completato, togli il segno' : 'Segna come completato';
    }
    var avanzamento = $('avanzamento');
    var quanti = document.querySelectorAll('.elenco .fatto').length;
    if (avanzamento && quanti) avanzamento.textContent = quanti === 1 ? 'Ne hai completato uno.' : 'Ne hai completati ' + quanti + '.';
  }
  if (bottone) {
    bottone.parentNode.hidden = false;
    bottone.addEventListener('click', function () {
      var n = Number(bottone.dataset.modulo);
      // Si rilegge prima di scrivere: un'altra scheda può aver aggiornato l'elenco.
      var attuali = leggi();
      var eraFatto = completati.indexOf(n) >= 0;
      completati = attuali.filter(function (x) { return x !== n; });
      if (!eraFatto) completati.push(n);
      $('stato-completa').textContent = scrivi(completati) ? '' : 'Il browser non permette di salvare: il segno vale solo per questa pagina.';
      segna();
    });
  }
  segna();

  // Copia del codice.
  function copia(testo) {
    if (navigator.clipboard) return navigator.clipboard.writeText(testo).catch(function () { return ripiego(testo); });
    return ripiego(testo);
  }
  function ripiego(testo) {
    var area = document.createElement('textarea');
    area.value = testo;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    var riuscita = document.execCommand('copy');
    area.remove();
    return riuscita ? Promise.resolve() : Promise.reject(new Error('copia non riuscita'));
  }
  document.querySelectorAll('.copia').forEach(function (b) {
    b.hidden = false;
    b.setAttribute('aria-live', 'polite');
    b.addEventListener('click', function () {
      var testo = b.closest('.codice').querySelector('code').textContent.replace(/\n$/, '');
      copia(testo).then(function () { return 'Copiato'; }, function () { return 'Non riuscito'; }).then(function (esito) {
        b.textContent = esito;
        b.focus();
        setTimeout(function () { b.textContent = 'Copia'; }, 2000);
      });
    });
  });

  // Ricerca nei titoli dei moduli e delle sezioni.
  var campo = $('cerca');
  var semplice = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  document.querySelector('.ricerca').hidden = false;
  function cerca() {
    var parole = semplice(campo.value).split(/\s+/).filter(Boolean);
    var lista = $('risultati');
    lista.replaceChildren();
    $('elenco-moduli').hidden = parole.length > 0;
    if (!parole.length) { $('esito-ricerca').textContent = ''; return; }
    var trovati = [];
    window.CORSO_INDICE.forEach(function (m) {
      var corrisponde = function (t) { return parole.every(function (p) { return semplice(t).indexOf(p) >= 0; }); };
      if (corrisponde(m.titolo)) trovati.push([m.pagina, m.titolo, 'Modulo ' + m.n]);
      m.sezioni.forEach(function (s) {
        if (corrisponde(s[0])) trovati.push([m.pagina + '#' + s[1], s[0], m.n + '. ' + m.titolo]);
      });
    });
    trovati.forEach(function (t) {
      var a = document.createElement('a');
      var dove = document.createElement('small');
      a.href = t[0];
      a.textContent = t[1];
      dove.textContent = t[2];
      a.append(dove);
      var li = document.createElement('li');
      li.append(a);
      lista.append(li);
    });
    $('esito-ricerca').textContent = trovati.length ? (trovati.length === 1 ? 'Un titolo trovato' : trovati.length + ' titoli trovati') : 'Nessun titolo trovato';
  }
  campo.addEventListener('input', cerca);
  campo.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && campo.value) { e.preventDefault(); campo.value = ''; cerca(); }
  });
  $('risultati').addEventListener('click', function (e) {
    if (e.target.closest('a')) mostraIndice(false);
  });

  // In stampa le risposte si leggono tutte, poi tornano com'erano.
  var chiusi = [];
  window.addEventListener('beforeprint', function () {
    chiusi = Array.prototype.slice.call(document.querySelectorAll('article details:not([open])'));
    chiusi.forEach(function (d) { d.open = true; });
  });
  window.addEventListener('afterprint', function () { chiusi.forEach(function (d) { d.open = false; }); });
})();
