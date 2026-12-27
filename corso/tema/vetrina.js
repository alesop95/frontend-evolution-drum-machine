// Vetrina: mostra una macchina alla volta. Script classico, come il resto del sito.
(function () {
  'use strict';
  var sezioni = Array.prototype.slice.call(document.querySelectorAll('.macchina'));
  var voci = Array.prototype.slice.call(document.querySelectorAll('.linea a'));
  var daServer = /^https?:$/.test(location.protocol);
  var misura = new ResizeObserver(function (e) {
    e.forEach(function (x) { x.target.style.setProperty('--scala', x.contentRect.width / 1100); });
  });

  function riempi(sezione) {
    var cornice = sezione.querySelector('.cornice');
    if (!cornice) return;
    var indirizzo = daServer ? cornice.dataset.server : cornice.dataset.file;
    if (!indirizzo) return; // resta il messaggio che spiega come avviare il server
    var quadro = document.createElement('iframe');
    quadro.title = 'Drum machine, ' + sezione.querySelector('h2').textContent;
    quadro.allow = 'autoplay';
    quadro.src = indirizzo;
    cornice.replaceChildren(quadro);
    misura.observe(cornice);
  }

  // Il codice di una macchina sta in un file a parte, caricato quando serve: funziona anche da file://.
  function apriCodice(sezione) {
    var visore = sezione.querySelector('.visore');
    if (!visore || visore.dataset.pronto) return;
    visore.dataset.pronto = '1';
    var script = document.createElement('script');
    script.src = 'risorse/codice/' + visore.dataset.codice + '.js';
    script.onload = function () { disegnaCodice(visore, window.CORSO_CODICE[visore.dataset.codice]); };
    script.onerror = function () { delete visore.dataset.pronto; visore.textContent = 'Il codice non si è caricato. Ricarica la pagina.'; };
    document.head.append(script);
  }

  function crea(tag, classe, testo) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo) e.textContent = testo;
    return e;
  }

  function disegnaCodice(visore, file) {
    var elenco = crea('ul', 'file');
    var figura = crea('figure', 'codice');
    var titolo = crea('figcaption');
    var nome = crea('span', 'percorso');
    var remoto = crea('a', 'remoto', 'Su GitHub');
    remoto.target = '_blank';
    remoto.rel = 'noopener';
    var pre = crea('pre');
    pre.tabIndex = 0;
    pre.setAttribute('role', 'group');
    var numeri = crea('span', 'numeri');
    numeri.setAttribute('aria-hidden', 'true');
    var codice = crea('code');
    var segno = crea('span', 'segno');
    titolo.append(nome, remoto);
    pre.append(segno, numeri, codice);
    figura.append(titolo, pre);
    var bottoni = file.map(function (f) {
      var b = crea('button', '', f.nome);
      b.type = 'button';
      b.addEventListener('click', function () { apri(f, b); });
      var li = crea('li');
      li.append(b);
      elenco.append(li);
      return b;
    });
    function apri(f, b) {
      bottoni.forEach(function (x) { x.removeAttribute('aria-current'); });
      b.setAttribute('aria-current', 'true');
      nome.textContent = f.nome;
      pre.setAttribute('aria-label', 'Codice: ' + f.nome);
      remoto.hidden = !f.url;
      if (f.url) remoto.href = f.urlGesto || f.url;
      codice.innerHTML = f.html; // prodotto da highlight.js durante la costruzione, dai file del progetto
      numeri.textContent = Array.from({ length: f.righe }, function (_, i) { return i + 1; }).join('\n');
      segno.hidden = !f.gesto;
      pre.scrollTo(0, 0);
      if (!f.gesto) return;
      segno.style.setProperty('--da', f.gesto[0] - 1);
      segno.style.setProperty('--righe', f.gesto[1] - f.gesto[0] + 1);
      pre.scrollTop = Math.max(0, segno.offsetTop - pre.clientHeight / 3);
    }
    visore.replaceChildren(elenco, figura);
    var primo = Math.max(0, file.findIndex(function (f) { return f.gesto; }));
    apri(file[primo], bottoni[primo]);
    elenco.scrollTop = Math.max(0, bottoni[primo].offsetTop - elenco.clientHeight / 2);
  }

  function mostra(sposta) {
    var scelta = sezioni.filter(function (s) { return '#' + s.id === location.hash; })[0] || sezioni[0];
    sezioni.forEach(function (s) {
      var attiva = s === scelta;
      if (s.hidden === !attiva && s.dataset.pronta) return;
      s.dataset.pronta = '1';
      s.hidden = !attiva;
      var quadro = s.querySelector('iframe');
      // Togliere la cornice ferma anche il suono della macchina che si lascia.
      if (!attiva && quadro) quadro.remove();
      if (attiva) { riempi(s); apriCodice(s); }
    });
    voci.forEach(function (a) {
      if (a.hash === '#' + scelta.id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    if (sposta) scelta.querySelector('h2').focus({ preventScroll: false });
  }
  window.addEventListener('hashchange', function () { mostra(true); });
  mostra(false);
})();
