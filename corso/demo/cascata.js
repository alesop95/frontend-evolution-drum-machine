// Linea del tempo di CSR, SSR, SSG e RSC. È un modello aritmetico, non una misura.
(function () {
  'use strict';
  var D = window.DemoCorso;
  var el = D.el, svg = D.svg, num = D.numero;
  // Grandezze del modello: dichiarate anche nel testo sotto il grafico.
  var KB = { vuoto: 2, html: 20, js: 180, jsRsc: 110, dati: 8, guscio: 8, resto: 12 };
  var MS = { server: 10, render: 30, esecuzione: 0.5, idratazione: 0.25, disegno: 10 };  // esecuzione e idratazione: ms per KB

  D.monta('cascata', function (radice) {
    var andata = D.cursore({ nome: 'Andata e ritorno di rete', min: 10, max: 500, passo: 10, valore: 100, mostra: function (v) { return v + ' ms'; }, cambia: disegna });
    var banda = D.cursore({ nome: 'Banda', min: 1, max: 50, valore: 10, mostra: function (v) { return v + ' Mbit/s'; }, cambia: disegna });
    var cpu = D.cursore({ nome: 'Lentezza della CPU del lettore', min: 1, max: 10, passo: 0.5, valore: 2, mostra: function (v) { return num(v, 1) + ' volte'; }, cambia: disegna });
    var dati = D.cursore({ nome: 'Attesa dei dati sul server', min: 0, max: 2000, passo: 50, valore: 400, mostra: function (v) { return v + ' ms'; }, cambia: disegna });
    var grafico = el('div'), corpo = el('tbody'), osserva = el('p');
    var larghezza = 600;

    function calcola() {
      var rtt = andata.valore, mezzo = rtt / 2, lento = cpu.valore, attesa = dati.valore;
      var scarica = function (kb) { return kb * 8 / banda.valore; };  // KB * 8 kbit / (Mbit/s) = ms

      function csr() {
        var s = [], t = mezzo;
        s.push(['server', t, t + MS.server]); t += MS.server + mezzo;
        s.push(['rete', t, t + scarica(KB.vuoto)]); t += scarica(KB.vuoto);
        var js = t + rtt; s.push(['rete', js, js + scarica(KB.js)]); t = js + scarica(KB.js);
        s.push(['cpu', t, t + KB.js * MS.esecuzione * lento]); t += KB.js * MS.esecuzione * lento;
        var guscio = t, sv = t + mezzo;
        s.push(['server', sv, sv + attesa]); t = sv + attesa + mezzo;
        s.push(['rete', t, t + scarica(KB.dati)]); t += scarica(KB.dati);
        s.push(['cpu', t, t + MS.disegno * lento]); t += MS.disegno * lento;
        return { nome: 'CSR', segmenti: s, primo: guscio, contenuto: t, interattivo: guscio };
      }
      // SSR e SSG differiscono solo per il lavoro del server prima del primo byte.
      function completa(nome, lavoro) {
        var s = [], t = mezzo;
        s.push(['server', t, t + lavoro]); t += lavoro + mezzo;
        var byte = t;
        s.push(['rete', t, t + scarica(KB.html)]); t += scarica(KB.html);
        var visto = t + MS.disegno * lento;
        s.push(['cpu', t, visto]);
        var js = Math.max(t, byte + rtt); s.push(['rete', js, js + scarica(KB.js)]);
        var pronto = Math.max(js + scarica(KB.js), visto), fine = pronto + KB.js * (MS.esecuzione + MS.idratazione) * lento;
        s.push(['cpu', pronto, fine]);
        return { nome: nome, segmenti: s, primo: visto, contenuto: visto, interattivo: fine };
      }
      function rsc() {
        var s = [], t = mezzo, fineDati = mezzo + MS.server + attesa + MS.render;
        s.push(['server', t, fineDati]); t += MS.server + mezzo;
        var byte = t;
        s.push(['rete', t, t + scarica(KB.guscio)]); t += scarica(KB.guscio);
        var guscio = t + MS.disegno * lento;
        s.push(['cpu', t, guscio]);
        var js = Math.max(t, byte + rtt), fineJs = js + scarica(KB.jsRsc);
        var arrivo = fineDati + mezzo, peso = scarica(KB.resto), fineArrivo = arrivo + peso;
        // Una sola connessione: se JS e resto dell'HTML si sovrappongono, il JS cede il passo.
        if (arrivo < fineJs && fineArrivo > js) {
          if (arrivo > js) s.push(['rete', js, arrivo]);
          else js = fineArrivo;
          fineJs = Math.max(js, fineArrivo) + (arrivo > js ? fineJs - arrivo : scarica(KB.jsRsc));
          s.push(['rete', fineArrivo, fineJs]);
        } else s.push(['rete', js, fineJs]);
        s.push(['rete', arrivo, fineArrivo]);
        var pronto = Math.max(fineJs, guscio), fine = pronto + KB.jsRsc * (MS.esecuzione + MS.idratazione) * lento;
        s.push(['cpu', pronto, fine]);
        // Se il contenuto arriva mentre il thread idrata, si vede quando il thread si libera.
        var libero = fineArrivo >= pronto && fineArrivo < fine ? fine : fineArrivo;
        var visto = Math.max(libero, guscio) + MS.disegno * lento;
        s.push(['cpu', visto - MS.disegno * lento, visto]);
        return { nome: 'RSC in streaming', segmenti: s, primo: guscio, contenuto: visto, interattivo: fine };
      }
      return [csr(), completa('SSR', MS.server + attesa + MS.render), completa('SSG', MS.server), rsc()];
    }

    function disegna() {
      var W = larghezza, stretto = W < 520, sin = 92, riga = 15, testa = 24, gruppo = testa + riga * 3 + 16;
      var r = calcola(), H = gruppo * r.length + 26;
      var fine = Math.max.apply(null, r.map(function (s) { return Math.max(s.contenuto, s.interattivo); }));
      var x = function (t) { return sin + t / fine * (W - sin - 12); };
      var corsie = { server: 0, rete: 1, cpu: 2 };
      var stile = {
        server: { fill: 'var(--pts-navy)' },
        rete: { fill: 'var(--pts-carta)', stroke: 'var(--pts-medio)', 'stroke-width': 1.5 },
        cpu: { fill: 'var(--pts-medio)' },
      };
      var nodi = [], passo = [50, 100, 200, 250, 500, 1000, 2000, 5000].filter(function (p) { return fine / p <= (W - sin) / 62; })[0] || 10000;
      for (var t = 0; t <= fine; t += passo) {
        nodi.push(svg('line', { x1: x(t), x2: x(t), y1: testa, y2: H - 22, stroke: 'var(--corso-riga)' }),
          svg('text', { x: x(t), y: H - 6, 'text-anchor': 'middle' }, String(t / 1000).replace('.', ',') + ' s'));
      }
      r.forEach(function (s, i) {
        var su = i * gruppo;
        nodi.push(svg('text', { x: 0, y: su + 15, class: 'nome' }, s.nome));
        ['Server', 'Rete', stretto ? 'CPU' : 'CPU lettore'].forEach(function (nome, k) {
          nodi.push(svg('text', { x: 0, y: su + testa + k * riga + 11 }, nome));
        });
        s.segmenti.forEach(function (g) {
          var a = { x: x(g[1]), y: su + testa + corsie[g[0]] * riga + 2, width: Math.max(1.5, x(g[2]) - x(g[1])), height: riga - 4 };
          nodi.push(svg('rect', Object.assign(a, stile[g[0]])));
        });
        var alto = su + testa - 1, basso = su + testa + 3 * riga + 1;
        [[s.contenuto, 'var(--corso-stringa)', null, 'C'], [s.interattivo, 'var(--corso-avviso)', '4 2', 'I']].forEach(function (m) {
          nodi.push(svg('line', { x1: x(m[0]), x2: x(m[0]), y1: alto, y2: basso, stroke: m[1], 'stroke-width': 2, 'stroke-dasharray': m[2] }));
          var vicino = Math.abs(x(s.contenuto) - x(s.interattivo)) < 14;
          var davanti = m[3] === 'C' ? s.contenuto <= s.interattivo : s.interattivo < s.contenuto;
          nodi.push(svg('text', { x: x(m[0]) + (vicino ? (davanti ? -6 : 6) : 0), y: alto - 3, 'text-anchor': 'middle', style: 'font-weight:700;fill:' + m[1] }, m[3]));
        });
      });
      grafico.replaceChildren(svg('svg', { viewBox: '0 0 ' + W + ' ' + H, height: H, role: 'img', 'aria-label': 'Linea del tempo delle quattro strategie. Gli istanti sono nella tabella che segue.' }, nodi));

      var ms = function (v) { return Math.round(v) + ' ms'; };
      corpo.replaceChildren.apply(corpo, r.map(function (s) {
        return el('tr', {}, [el('th', { scope: 'row' }, s.nome), el('td', {}, ms(s.primo)), el('td', {}, ms(s.contenuto)), el('td', {}, ms(s.interattivo))]);
      }));
      var c = r[0], ssr = r[1], f = r[3], testo = [];
      testo.push(ssr.contenuto < c.contenuto
        ? 'SSR mostra il contenuto ' + ms(c.contenuto - ssr.contenuto) + ' prima di CSR, perché i dati si chiedono sul server senza aspettare il JavaScript.'
        : 'Con questi valori SSR non anticipa il contenuto rispetto a CSR.');
      testo.push('In SSR passano ' + ms(ssr.interattivo - ssr.contenuto) + " fra contenuto visibile e pagina interattiva: in quell'intervallo i pulsanti si vedono ma non rispondono.");
      if (dati.valore > 0) testo.push("L'attesa dei dati sposta tutta la pagina SSR, ma con lo streaming il guscio compare a " + ms(f.primo) + ' e solo la parte lenta arriva dopo. SSG non la paga alla visita: l\'ha pagata alla build, e mostra i dati di allora.');
      osserva.textContent = testo.join(' ');
    }

    radice.append(
      D.titolo(radice, 'Dalla richiesta alla pagina interattiva'),
      el('p', {}, 'Modello didattico, non una misura: gli istanti sono calcolati da poche somme con grandezze scelte per il corso. Serve a vedere quale attesa blocca quale, non a prevedere i tempi di una pagina vera.'),
      el('div', { class: 'demo-comandi' }, [andata.nodo, banda.nodo, cpu.nodo, dati.nodo]),
      el('p', { class: 'nota' }, 'C, linea continua: contenuto visibile, dati compresi. I, linea tratteggiata: pagina interattiva.'),
      grafico,
      el('div', { class: 'tabella', tabindex: 0, role: 'group', 'aria-label': 'Istanti calcolati dal modello' }, el('table', {}, [
        el('thead', {}, el('tr', {}, ['Strategia', 'Prima interfaccia', 'Contenuto', 'Interattiva'].map(function (t) { return el('th', { scope: 'col' }, t); }))), corpo])),
      osserva,
      el('p', {}, "Alza la lentezza della CPU: peggiora chi spedisce più JavaScript. Alza l'andata e ritorno: CSR la paga tre volte prima di mostrare i dati. Alza l'attesa dei dati e confronta SSR con lo streaming."),
      el('details', {}, [el('summary', {}, 'Ipotesi del modello'), el('p', {},
        'Connessione già aperta. JavaScript: ' + KB.js + ' KB, ' + KB.jsRsc + ' KB con RSC. HTML: ' + KB.vuoto + ' KB in CSR, ' + KB.html + ' KB negli altri casi. Esecuzione ' + num(MS.esecuzione, 2) + ' ms per KB e idratazione ' + num(MS.idratazione, 2)
        + ' ms per KB su CPU non rallentata. Server: ' + MS.server + ' ms per rispondere e ' + MS.render + ' ms per il rendering. La pagina SSG è servita già pronta. Non sono modellati compressione, cache, priorità delle risorse e avvio lento di TCP.')])
    );
    D.seguiLarghezza(grafico, function (l) { larghezza = l; disegna(); });
    disegna();
  });
})();
