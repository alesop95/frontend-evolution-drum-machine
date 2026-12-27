// setInterval contro pianificazione anticipata: scarti misurati davvero in questa pagina.
(function () {
  'use strict';
  var D = window.DemoCorso;
  var el = D.el, svg = D.svg, num = D.numero;
  var CONTROLLO = 25;        // ms fra due controlli del pianificatore
  var MASSIMO_COLPI = 480;   // arresto automatico
  var VISIBILI = 40;

  D.monta('jitter', function (radice) {
    var tempo = D.cursore({ nome: 'Tempo', min: 60, max: 180, valore: 120, mostra: function (v) { return v + ' BPM, un colpo ogni ' + Math.round(15000 / v) + ' ms'; } });
    var orizzonte = D.cursore({ nome: 'Anticipo della pianificazione', min: 30, max: 400, passo: 10, valore: 100, mostra: function (v) { return v + ' ms'; } });
    var blocco = D.cursore({ nome: 'Durata del blocco', min: 20, max: 600, passo: 10, valore: 80, mostra: function (v) { return v + ' ms'; } });
    var ascolto = D.scelta({ nome: 'Che cosa ascoltare', valore: 'niente', voci: [['niente', 'niente'], ['intervallo', 'setInterval'], ['anticipo', 'pianificazione anticipata']] });
    var grafico = el('div');
    var corpo = el('tbody');
    var osserva = el('p', { role: 'status' });
    var avvia = D.bottone('Avvia la misura', function () { if (corsa) ferma('Misura ferma.'); else parti(); }, true);
    var blocca = D.bottone('Blocca il thread', bloccaThread);
    var larghezza = 600;
    var corsa = null;
    var dati = { intervallo: [], anticipo: [] };
    var ultimoBlocco = null;
    var daDisegnare = false;

    function colpo(ctx, quando, frequenza) {
      var osc = ctx.createOscillator(), g = ctx.createGain(), t = Math.max(quando, ctx.currentTime);
      osc.frequency.value = frequenza;
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    }

    function parti() {
      avvia.disabled = true;
      D.audio().then(function (ctx) {
        avvia.disabled = false;
        avvia.textContent = 'Ferma la misura';
        dati = { intervallo: [], anticipo: [] };
        ultimoBlocco = null;
        osserva.textContent = 'Misura in corso. Lascia passare qualche colpo, poi blocca il thread.';
        var periodo = 15000 / tempo.valore;
        var c = corsa = { ctx: ctx, periodo: periodo };

        // Strategia 1: il colpo suona quando setInterval richiama la funzione.
        var inizio = performance.now(), n1 = 0;
        c.t1 = setInterval(function () {
          n1 += 1;
          dati.intervallo.push(performance.now() - (inizio + n1 * periodo));
          if (ascolto.valore === 'intervallo') colpo(ctx, ctx.currentTime, 660);
          if (n1 >= MASSIMO_COLPI) ferma('Misura terminata dopo ' + MASSIMO_COLPI + ' colpi.');
          else chiediDisegno();
        }, periodo);

        // Strategia 2: un controllo frequente consegna all'AudioContext i colpi in arrivo.
        // Se il tempo previsto è già passato, il colpo può partire solo adesso: quello è lo scarto.
        var inizioAudio = ctx.currentTime + 0.05, n2 = 1;
        c.t2 = setInterval(function () {
          while (true) {
            var previsto = inizioAudio + n2 * periodo / 1000, ora = ctx.currentTime;
            if (previsto > ora + orizzonte.valore / 1000) break;
            dati.anticipo.push(Math.max(0, ora - previsto) * 1000);
            if (ascolto.valore === 'anticipo') colpo(ctx, previsto, 660);
            n2 += 1;
          }
        }, CONTROLLO);
        disegna();
      }).catch(function (e) { avvia.disabled = false; osserva.textContent = 'Audio non disponibile: ' + e.message; });
    }

    function ferma(testo) {
      clearInterval(corsa.t1);
      clearInterval(corsa.t2);
      corsa = null;
      avvia.textContent = 'Avvia la misura';
      if (testo) osserva.textContent = testo;
      disegna();
    }

    function bloccaThread() {
      if (!corsa) { osserva.textContent = 'Avvia prima la misura: senza colpi in corso il blocco non ha niente da ritardare.'; return; }
      var c = corsa, n1 = dati.intervallo.length, n2 = dati.anticipo.length, durata = blocco.valore;
      var base = n1 ? dati.intervallo[n1 - 1] : 0;
      var da = performance.now();
      while (performance.now() - da < durata) { /* occupa il thread di proposito */ }
      ultimoBlocco = { intervallo: n1, anticipo: n2 };
      setTimeout(function () {
        if (corsa !== c) return;
        var s1 = dati.intervallo.slice(n1), s2 = dati.anticipo.slice(n2);
        var peggio1 = s1.length ? Math.max.apply(null, s1) : 0, peggio2 = s2.length ? Math.max.apply(null, s2) : 0;
        var testo = 'Dopo un blocco di ' + durata + ' ms il ritardo massimo è ' + num(peggio1, 1) + ' ms con setInterval e ' + num(peggio2, 1) + ' ms con la pianificazione anticipata. ';
        testo += peggio2 < 1 && peggio1 - base < 10
          ? 'Il blocco è caduto quasi tutto fra un colpo e l\'altro: ripetilo, o allungalo fino a superare i ' + num(c.periodo) + ' ms fra due colpi.'
          : peggio2 < 1
          ? "I colpi che cadevano durante il blocco erano già stati consegnati al thread audio, quindi non ne hanno risentito."
          : "Il blocco è durato più dell'anticipo ancora disponibile: nessuno ha potuto consegnare i colpi in tempo. Aumenta l'anticipo e riprova.";
        if (s1.length && s1[s1.length - 1] > c.periodo * 0.8) testo += ' setInterval non recupera i richiami saltati: da qui in poi ogni suo colpo resta indietro rispetto alla griglia.';
        osserva.textContent = testo;
      }, c.periodo * 3 + 50);
    }

    function chiediDisegno() {
      if (daDisegnare) return;
      daDisegnare = true;
      requestAnimationFrame(function () { daDisegnare = false; disegna(); });
    }

    function disegna() {
      var W = larghezza, sin = 60, alto = 96, fra = 42, H = 2 * (alto + fra);
      var serie = [['intervallo', 'setInterval'], ['anticipo', 'Pianificazione anticipata']];
      var finestre = serie.map(function (s) { return dati[s[0]].slice(-VISIBILI); });
      var massimo = Math.max.apply(null, [10].concat(finestre[0], finestre[1]));
      var tetto = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].filter(function (v) { return v >= massimo; })[0] || Math.ceil(massimo);
      var passo = (W - sin - 6) / VISIBILI;
      var nodi = [];
      serie.forEach(function (s, r) {
        var su = r * (alto + fra) + fra - 6, base = su + alto - 4;
        nodi.push(
          svg('text', { x: 0, y: su - 12, class: 'nome' }, s[1]),
          svg('line', { x1: sin, x2: W, y1: base, y2: base, stroke: 'var(--pts-medio)' }),
          svg('line', { x1: sin, x2: W, y1: su, y2: su, stroke: 'var(--corso-riga)' }),
          svg('text', { x: sin - 6, y: su + 5, 'text-anchor': 'end' }, tetto + ' ms'),
          svg('text', { x: sin - 6, y: base + 4, 'text-anchor': 'end' }, '0')
        );
        var primo = Math.max(0, dati[s[0]].length - VISIBILI);
        if (ultimoBlocco && ultimoBlocco[s[0]] >= primo) {
          var xb = sin + (ultimoBlocco[s[0]] - primo) * passo;
          nodi.push(svg('line', { x1: xb, x2: xb, y1: su, y2: base, stroke: 'var(--corso-avviso)', 'stroke-dasharray': '4 3' }));
        }
        finestre[r].forEach(function (v, i) {
          var h = Math.max(2, Math.max(0, v) / tetto * (base - su));
          nodi.push(svg('rect', { x: sin + i * passo + 1, y: base - h, width: Math.max(2, passo - 2), height: h, fill: 'var(--pts-accento)' }));
        });
      });
      grafico.replaceChildren(svg('svg', { viewBox: '0 0 ' + W + ' ' + H, height: H, role: 'img', 'aria-label': 'Ritardo di ogni colpo rispetto alla griglia, ultimi ' + VISIBILI + ' colpi. I valori riassuntivi sono nella tabella che segue.' }, nodi));
      corpo.replaceChildren.apply(corpo, serie.map(function (s) {
        var v = dati[s[0]], assoluti = v.map(Math.abs);
        var media = v.length ? assoluti.reduce(function (a, b) { return a + b; }, 0) / v.length : null;
        return el('tr', {}, [el('th', { scope: 'row' }, s[1]), el('td', {}, String(v.length)),
          el('td', {}, media == null ? '-' : num(media, 1) + ' ms'), el('td', {}, media == null ? '-' : num(Math.max.apply(null, assoluti), 1) + ' ms')]);
      }));
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && corsa) ferma('Misura fermata: in una scheda nascosta il browser rallenta i timer e i numeri non sarebbero confrontabili.');
    });

    radice.append(
      D.titolo(radice, 'Scarto dalla griglia: setInterval e pianificazione anticipata'),
      el('p', {}, 'Le due strategie girano insieme su questo thread. Ogni barra è lo scarto misurato di un colpo: per setInterval, fra il momento previsto e quello in cui la funzione viene chiamata; per la pianificazione anticipata, fra il tempo previsto e il primo tempo utile quando il colpo viene consegnato all\'AudioContext.'),
      el('div', { class: 'demo-comandi' }, [tempo.nodo, orizzonte.nodo, blocco.nodo]),
      ascolto.nodo,
      el('div', { class: 'demo-azioni' }, [avvia, blocca]),
      osserva, grafico,
      el('div', { class: 'tabella', tabindex: 0, role: 'group', 'aria-label': 'Scarti misurati' }, el('table', {}, [
        el('thead', {}, el('tr', {}, ['Strategia', 'Colpi', 'Scarto medio', 'Scarto massimo'].map(function (t) { return el('th', { scope: 'col' }, t); }))), corpo])),
      el('p', {}, "Prova prima un blocco più corto dell'anticipo, poi uno più lungo. La linea tratteggiata segna il blocco. Un cambio di tempo vale dalla misura successiva."),
      el('p', { class: 'nota' }, "Sono misure di questo browser su questa macchina, con performance.now() e AudioContext.currentTime. Non comprendono la latenza dell'uscita audio, che si aggiunge a entrambe le strategie.")
    );
    D.seguiLarghezza(grafico, function (l) { larghezza = l; disegna(); });
    disegna();
  });
})();
