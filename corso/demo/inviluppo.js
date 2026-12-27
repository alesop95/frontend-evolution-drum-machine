// Inviluppo di ampiezza regolabile e ascoltabile.
(function () {
  'use strict';
  var D = window.DemoCorso;
  var el = D.el, svg = D.svg, num = D.numero;
  var FONDO = 0.001;   // la rampa esponenziale non può arrivare a zero
  var VOLUME = 0.25;   // riduzione fissa dopo l'inviluppo
  var ANTICIPO = 0.03;

  D.monta('inviluppo', function (radice) {
    var attacco = D.cursore({ nome: 'Attacco', min: 0, max: 200, valore: 5, mostra: function (v) { return v + ' ms'; }, cambia: disegna });
    var decadimento = D.cursore({ nome: 'Decadimento', min: 20, max: 1200, passo: 10, valore: 350, mostra: function (v) { return v + ' ms'; }, cambia: disegna });
    var picco = D.cursore({ nome: 'Picco del guadagno', min: 0.1, max: 1, passo: 0.05, valore: 0.9, mostra: function (v) { return num(v, 2); }, cambia: disegna });
    var altezza = D.cursore({ nome: "Frequenza dell'oscillatore", min: 60, max: 880, passo: 10, valore: 180, mostra: function (v) { return v + ' Hz'; }, cambia: disegna });
    var forma = D.scelta({
      nome: 'Forma del decadimento', valore: 'esponenziale', cambia: disegna,
      voci: [['esponenziale', 'esponenziale'], ['lineare', 'lineare'], ['netto', 'nessuno, taglio netto']],
    });
    var grafico = el('div');
    var osserva = el('p');
    var codice = el('code');
    var stato = el('p', { role: 'status', class: 'nota' });
    var larghezza = 600;
    var cursoreTempo = null;
    var scala = null;
    var voce = null;

    function durata() { return (attacco.valore + decadimento.valore) / 1000; }
    function guadagno(t) {
      var a = attacco.valore / 1000, d = decadimento.valore / 1000, p = picco.valore;
      if (t < 0 || t > a + d) return 0;
      if (t < a) return p * t / a;
      var q = (t - a) / d;
      if (forma.valore === 'netto') return p;
      if (forma.valore === 'lineare') return p + (FONDO - p) * q;
      return p * Math.pow(FONDO / p, q);
    }

    function disegna() {
      var W = larghezza, H = 220, sin = 34, giu = 28, su = 10;
      var fine = Math.max(0.1, durata() * 1.08);
      var x = function (t) { return sin + t / fine * (W - sin - 6); };
      var y = function (g) { return H - giu - g * (H - giu - su); };
      scala = { x: x, fine: fine };
      var punti = [];
      for (var i = 0; i <= 400; i += 1) punti.push(i / 400 * fine);
      punti.push(attacco.valore / 1000, durata(), durata() + 1e-6);
      punti.sort(function (a, b) { return a - b; });
      var tacche = [0, 0.5, 1].map(function (g) {
        return [svg('line', { x1: sin, x2: W - 6, y1: y(g), y2: y(g), stroke: 'var(--corso-riga)' }), svg('text', { x: sin - 6, y: y(g) + 4, 'text-anchor': 'end' }, num(g, 1))];
      });
      var passo = [0.02, 0.05, 0.1, 0.2, 0.5].filter(function (p) { return fine / p <= W / 90; })[0] || 0.5;
      for (var t = 0; t <= fine; t += passo) tacche.push([svg('text', { x: x(t), y: H - 8, 'text-anchor': t ? 'middle' : 'start' }, Math.round(t * 1000) + ' ms')]);
      cursoreTempo = svg('line', { y1: su, y2: H - giu, stroke: 'var(--corso-avviso)', 'stroke-width': 2, visibility: 'hidden' });
      var descrizione = 'Guadagno nel tempo: sale a ' + num(picco.valore, 2) + ' in ' + attacco.valore + ' ms, poi '
        + (forma.valore === 'netto' ? 'resta costante per ' + decadimento.valore + ' ms e si interrompe.' : 'scende in modo ' + forma.valore + ' in ' + decadimento.valore + ' ms.');
      grafico.replaceChildren(svg('svg', { viewBox: '0 0 ' + W + ' ' + H, height: H, role: 'img', 'aria-label': descrizione }, [].concat.apply([], tacche).concat([
        svg('polyline', { points: punti.map(function (t) { return x(t).toFixed(1) + ',' + y(guadagno(t)).toFixed(1); }).join(' '), fill: 'none', stroke: 'var(--pts-accento)', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }),
        cursoreTempo,
      ])));

      var a = attacco.valore / 1000, p = picco.valore;
      var righe = ['osc.frequency.value = ' + altezza.valore + ';', a ? 'gain.setValueAtTime(0, t);' : 'gain.setValueAtTime(' + p + ', t);'];
      if (a) righe.push('gain.linearRampToValueAtTime(' + p + ', t + ' + a + ');');
      if (forma.valore !== 'netto') righe.push('gain.' + (forma.valore === 'lineare' ? 'linear' : 'exponential') + 'RampToValueAtTime(' + FONDO + ', t + ' + Number(durata().toFixed(3)) + ');');
      righe.push('osc.stop(t + ' + Number(durata().toFixed(3)) + ');');
      codice.textContent = righe.join('\n');

      osserva.textContent = forma.valore === 'netto'
        ? "Il guadagno passa da " + num(p, 2) + " a zero in un istante: se l'onda in quel momento non vale zero, la membrana dell'altoparlante deve saltare e si sente uno schiocco alla fine della nota."
        : forma.valore === 'lineare'
          ? "La retta sembra regolare a vedersi, ma l'orecchio percepisce il volume in modo circa logaritmico: il suono pare restare forte e spegnersi all'improvviso verso la fine."
          : "La curva perde la stessa frazione di ampiezza in ogni intervallo uguale, come un corpo percosso che smorza: a metà del decadimento il guadagno è " + num(p * Math.sqrt(FONDO / p), 3) + ". Confrontala a orecchio con quella lineare, a parità di durata.";
      if (attacco.valore === 0) osserva.textContent += " Con attacco zero il guadagno parte già al picco. L'oscillatore comincia da zero, quindi qui lo schiocco iniziale è debole; con un campione che comincia lontano da zero sarebbe netto.";
      else if (attacco.valore >= 60) osserva.textContent += ' Con un attacco così lungo la nota entra in dissolvenza e non si percepisce più come un colpo.';
    }

    function suona() {
      D.audio().then(function (ctx) {
        if (voce) { try { voce.stop(); } catch (e) { /* già finita */ } }
        var t = ctx.currentTime + ANTICIPO, a = attacco.valore / 1000, p = picco.valore, fine = t + durata();
        var osc = ctx.createOscillator(), inviluppo = ctx.createGain(), uscita = ctx.createGain();
        osc.frequency.value = altezza.valore;
        uscita.gain.value = VOLUME;
        inviluppo.gain.setValueAtTime(a ? 0 : p, t);
        if (a) inviluppo.gain.linearRampToValueAtTime(p, t + a);
        if (forma.valore === 'lineare') inviluppo.gain.linearRampToValueAtTime(FONDO, fine);
        if (forma.valore === 'esponenziale') inviluppo.gain.exponentialRampToValueAtTime(FONDO, fine);
        osc.connect(inviluppo).connect(uscita).connect(ctx.destination);
        osc.start(t);
        osc.stop(fine);
        voce = osc;
        osc.onended = function () { if (voce === osc) voce = null; };
        stato.textContent = '';
        (function segui() {
          var ora = ctx.currentTime - t;
          var visibile = voce === osc && ora >= 0 && ora <= durata();
          cursoreTempo.setAttribute('visibility', visibile ? 'visible' : 'hidden');
          if (visibile) { cursoreTempo.setAttribute('x1', scala.x(ora)); cursoreTempo.setAttribute('x2', scala.x(ora)); }
          if (voce === osc && ctx.currentTime < fine + 0.5) requestAnimationFrame(segui);
        })();
      }).catch(function (e) { stato.textContent = 'Audio non disponibile: ' + e.message; });
    }

    radice.append(
      D.titolo(radice, 'Inviluppo di ampiezza di un colpo'),
      el('p', {}, 'Regola la curva del guadagno e ascoltala applicata a un oscillatore sinusoidale. Il suono parte solo quando premi il pulsante, a volume ridotto.'),
      el('div', { class: 'demo-comandi' }, [attacco.nodo, decadimento.nodo, picco.nodo, altezza.nodo]),
      forma.nodo,
      el('div', { class: 'demo-azioni' }, D.bottone('Ascolta il colpo', suona, true)),
      stato, grafico, osserva,
      el('p', { class: 'nota' }, 'Le chiamate equivalenti, con t istante di inizio e gain = nodo.gain:'),
      el('pre', { tabindex: 0, role: 'group', 'aria-label': 'Chiamate Web Audio equivalenti' }, codice)
    );
    D.seguiLarghezza(grafico, function (l) { larghezza = l; disegna(); });
    disegna();
  });
})();
