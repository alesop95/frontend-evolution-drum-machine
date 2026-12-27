/*!
 * jquery.drummachine - la drum machine del corso come plugin jQuery
 *
 *   $('#macchina').drumMachine({ bpm: 90 });     crea
 *   $('#macchina').drumMachine('avvia');         comanda, e resta concatenabile
 *   $('#macchina').drumMachine('tempo');         legge dalla prima della collezione
 */
;(function ($, window, document) {
  'use strict';

  var NOME = 'drumMachine';
  var contatore = 0;
  var contesto = null; // uno per pagina, condiviso: i browser ne limitano il numero

  /* ── Funzioni senza DOM ─────────────────────────────────────────────── */

  function intervallo(bpm) {
    return Math.round(60000 / bpm);
  }

  function etichetta(passo) {
    return 'STEP ' + (passo < 9 ? '0' : '') + (passo + 1);
  }

  /* ── Suoni ──────────────────────────────────────────────────────────── */

  function prendiContesto() {
    if (!contesto) {
      contesto = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (contesto.state === 'suspended') {
      contesto.resume();
    }
    return contesto;
  }

  function rumore(c, secondi) {
    var campioni = Math.floor(c.sampleRate * secondi);
    var buffer = c.createBuffer(1, campioni, c.sampleRate);
    var dati = buffer.getChannelData(0);
    var sorgente = c.createBufferSource();
    for (var i = 0; i < campioni; i++) {
      dati[i] = Math.random() * 2 - 1;
    }
    sorgente.buffer = buffer;
    return sorgente;
  }

  function sfuma(c, volume, inizio, durata) {
    var guadagno = c.createGain();
    guadagno.gain.setValueAtTime(volume, inizio);
    guadagno.gain.exponentialRampToValueAtTime(0.001, inizio + durata);
    return guadagno;
  }

  function filtro(c, tipo, frequenza) {
    var f = c.createBiquadFilter();
    f.type = tipo;
    f.frequency.value = frequenza;
    return f;
  }

  // Un suono per gruppo di quattro tasti, con gli stessi valori della tappa 0.
  var colpi = [
    function cassa(c, uscita, ora) {
      var osc = c.createOscillator();
      var volume = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, ora);
      osc.frequency.exponentialRampToValueAtTime(50, ora + 0.15);
      volume.gain.setValueAtTime(0, ora);
      volume.gain.linearRampToValueAtTime(0.9, ora + 0.005);
      volume.gain.exponentialRampToValueAtTime(0.001, ora + 0.35);
      osc.connect(volume);
      volume.connect(uscita);
      osc.start(ora);
      osc.stop(ora + 0.4);
    },
    function rullante(c, uscita, ora) {
      var fruscio = rumore(c, 0.15);
      var volumeFruscio = sfuma(c, 0.8, ora, 0.18);
      var osc = c.createOscillator();
      var volumeOsc = sfuma(c, 0.5, ora, 0.06);
      osc.type = 'triangle';
      osc.frequency.value = 180;
      fruscio.connect(volumeFruscio);
      volumeFruscio.connect(uscita);
      osc.connect(volumeOsc);
      volumeOsc.connect(uscita);
      fruscio.start(ora);
      fruscio.stop(ora + 0.2);
      osc.start(ora);
      osc.stop(ora + 0.1);
    },
    function piatto(c, uscita, ora) {
      var fruscio = rumore(c, 0.05);
      var acuti = filtro(c, 'highpass', 7000);
      var volume = sfuma(c, 0.7, ora, 0.05);
      fruscio.connect(acuti);
      acuti.connect(volume);
      volume.connect(uscita);
      fruscio.start(ora);
      fruscio.stop(ora + 0.06);
    },
    function battito(c, uscita, ora) {
      $.each([0, 0.012, 0.024], function (_, ritardo) {
        var inizio = ora + ritardo;
        var fruscio = rumore(c, 0.04);
        var medi = filtro(c, 'bandpass', 1200);
        var volume = sfuma(c, 0.5, inizio, 0.1);
        medi.Q.value = 0.7;
        fruscio.connect(medi);
        medi.connect(volume);
        volume.connect(uscita);
        fruscio.start(inizio);
        fruscio.stop(inizio + 0.12);
      });
    }
  ];

  /* ── Una macchina ───────────────────────────────────────────────────── */

  function Macchina(radice, opzioni) {
    this.$radice = $(radice);
    this.opzioni = opzioni;
    // Distingue i gestori di questa macchina su document e window, che sono di tutti.
    this.spazio = '.' + NOME + '.' + NOME + (++contatore);
    this.attivo = 0;
    this.timer = null;
    this.analizzatore = null;

    this.trovaParti();
    this.costruisci();
    this.collega();

    this.$tempo.val(opzioni.bpm);
    this.aggiornaTempo();
    this.ritmo(opzioni.ritmo);
    this.mostra();
    this.misuraOnda();
    this.disegna();
  }

  Macchina.prototype = {

    constructor: Macchina,

    trovaParti: function () {
      var $r = this.$radice;
      this.$muto = $r.find('.js-muto');
      this.$marcia = $r.find('.js-marcia');
      this.$tempo = $r.find('.js-tempo');
      this.$tempoTesto = $r.find('.js-tempo-testo');
      this.$passo = $r.find('.js-passo');
      this.$canali = $r.find('.js-canali');
      this.$barra = $r.find('.js-tasti');
      this.$onda = $r.find('.js-onda');
      this.$spia = $r.find('.js-spia');
      this.$stato = $r.find('.js-stato');
    },

    costruisci: function () {
      var canali = $.map(this.opzioni.strumenti, function (nome) {
        return $('<div class="tune"></div>')
          .append('<div class="light tune-element"></div>')
          .append($('<div class="label tune-element"></div>').text(nome))
          .append('<div class="knob tune-element"><div class="line tune-element"></div></div>')
          .get();
      });
      var tasti = $.map(this.opzioni.colori, function (colore, gruppo) {
        var pezzi = gruppo ? $('<div class="step-separator"></div>').get() : [];
        for (var i = 0; i < 4; i++) {
          pezzi.push($('<div class="step"><div class="dot"></div></div>')
            .addClass(colore + '-step')
            .attr('data-passo', gruppo * 4 + i)[0]);
        }
        return pezzi;
      });

      // Un solo inserimento per barra, a elementi pronti.
      this.$canali.empty().append(canali);
      this.$barra.empty().append(tasti);
      this.$luci = this.$canali.find('.light');
      this.$tasti = this.$barra.find('.step');
      this.$punti = this.$barra.find('.dot');
      this.$canali.find('.knob').data('gradi', -30);
    },

    collega: function () {
      var macchina = this;

      this.$radice
        .on('click' + this.spazio, '.step', function () {
          macchina.commuta($(this).data('passo'));
        })
        .on('click' + this.spazio, '.js-marcia', function () {
          macchina[macchina.timer ? 'ferma' : 'avvia']();
        })
        .on('click' + this.spazio, '.js-muto', function () {
          macchina.muto();
        })
        .on('input' + this.spazio, '.js-tempo', function () {
          macchina.aggiornaTempo();
        })
        .on('mousedown' + this.spazio, '.knob', function (evento) {
          evento.preventDefault();
          macchina.trascina($(this), evento.clientY);
        });

      $(window).on('resize' + this.spazio, function () {
        macchina.misuraOnda();
      });
    },

    /* Comandi */

    avvia: function () {
      if (this.timer) { return; }
      this.accendiAudio();
      this.attivo = -1;
      this.riparti();
      this.$marcia.addClass('playing').text('■ STOP');
      this.$stato.text('Playing at ' + this.tempo() + ' BPM');
      this.mostra();
    },

    ferma: function () {
      if (!this.timer) { return; }
      clearInterval(this.timer);
      this.timer = null;
      this.attivo = -1;
      this.$marcia.removeClass('playing').text('▶ PLAY');
      this.$stato.text('Stopped');
      this.mostra();
    },

    commuta: function (passo) {
      var $punto;
      if (!(passo >= 0 && passo < this.$punti.length)) {
        $.error(NOME + ': passo inesistente ' + passo);
      }
      $punto = this.$punti.eq(passo).toggleClass('clicked');
      this.accendiAudio();
      if ($punto.hasClass('clicked')) {
        this.suona(passo);
      }
    },

    // Il muto spegne i punti e li mette da parte, come nella tappa 0.
    muto: function () {
      var $accesi = this.$punti.filter('.clicked');
      this.accendiAudio();
      this.$punti.removeClass('clicked');
      if (this.inMuto()) {
        this.$muto.data('accesi').addClass('clicked');
        this.$muto.removeData('accesi').removeClass('muted-icon').text('🔊');
      } else {
        this.$muto.data('accesi', $accesi).addClass('muted-icon').text('🔇');
      }
    },

    tempo: function (bpm) {
      if (bpm === undefined) {
        return parseInt(this.$tempo.val(), 10);
      }
      if (typeof bpm !== 'number' || !isFinite(bpm)) {
        $.error(NOME + ': il tempo deve essere un numero');
      }
      this.$tempo.val(bpm); // il cursore applica da sé minimo e massimo
      this.aggiornaTempo();
    },

    ritmo: function (passi) {
      var $accesi;
      if (passi === undefined) {
        return (this.inMuto() ? this.$muto.data('accesi') : this.$punti.filter('.clicked'))
          .map(function () { return $(this).parent().data('passo'); })
          .get();
      }
      $accesi = this.$punti.filter(function (i) { return $.inArray(i, passi) >= 0; });
      if (this.inMuto()) {
        this.$muto.data('accesi', $accesi);
      } else {
        this.$punti.removeClass('clicked');
        $accesi.addClass('clicked');
      }
    },

    distruggi: function () {
      this.ferma();
      cancelAnimationFrame(this.fotogramma);
      if (this.analizzatore) { this.analizzatore.disconnect(); }
      this.$radice.off(this.spazio).removeData(NOME);
      $(window).add(document).off(this.spazio);
      this.$canali.add(this.$barra).empty();
    },

    inMuto: function () {
      return this.$muto.hasClass('muted-icon');
    },

    /* Orologio */

    riparti: function () {
      var macchina = this;
      clearInterval(this.timer);
      this.timer = setInterval(function () { macchina.batti(); }, intervallo(this.tempo()));
    },

    batti: function () {
      this.attivo = (this.attivo + 1) % this.$tasti.length;
      // Lo schermo è la fonte: se il punto ha la classe, il passo suona.
      if (!this.inMuto() && this.$punti.eq(this.attivo).hasClass('clicked')) {
        this.suona(this.attivo);
      }
      this.mostra();
    },

    aggiornaTempo: function () {
      this.$tempoTesto.text(this.tempo());
      if (this.timer) {
        this.riparti();
        this.$stato.text('Playing at ' + this.tempo() + ' BPM');
      }
    },

    mostra: function () {
      this.$tasti.removeClass('active-step');
      this.$luci.removeClass('light-on');
      if (this.attivo >= 0) { // .eq(-1) sarebbe l'ultimo elemento, non nessuno
        this.$tasti.eq(this.attivo).addClass('active-step');
        if (this.timer) { this.$luci.eq(this.attivo).addClass('light-on'); }
      }
      this.$passo.text(this.timer ? etichetta(this.attivo) : 'STEP —');
    },

    /* Manopole */

    trascina: function ($manopola, y) {
      var spazio = this.spazio;
      $(document)
        .on('mousemove' + spazio, function (evento) {
          var gradi = $manopola.data('gradi') + y - evento.clientY;
          gradi = Math.max(-150, Math.min(150, gradi));
          y = evento.clientY;
          $manopola.data('gradi', gradi)
            .find('.line').css('transform', 'translateX(-50%) rotate(' + gradi + 'deg)');
        })
        .on('mouseup' + spazio, function () {
          $(document).off(spazio);
        });
    },

    /* Audio e oscilloscopio */

    accendiAudio: function () {
      var c = prendiContesto();
      if (!this.analizzatore) {
        this.analizzatore = c.createAnalyser();
        this.analizzatore.fftSize = 1024;
        this.analizzatore.connect(c.destination);
        this.campioni = new Uint8Array(this.analizzatore.frequencyBinCount);
        this.$spia.addClass('active');
        this.$stato.text('Web Audio API active');
      }
    },

    suona: function (passo) {
      colpi[Math.floor(passo / 4)](contesto, this.analizzatore, contesto.currentTime);
    },

    misuraOnda: function () {
      var tela = this.$onda[0];
      tela.width = tela.offsetWidth;
      tela.height = tela.offsetHeight;
    },

    disegna: function () {
      var macchina = this;
      var tela = this.$onda[0];
      var g = tela.getContext('2d');
      var w = tela.width;
      var h = tela.height;

      this.fotogramma = requestAnimationFrame(function () { macchina.disegna(); });

      g.clearRect(0, 0, w, h);
      g.beginPath();
      if (!this.analizzatore) {
        g.strokeStyle = '#1a3a2a';
        g.lineWidth = 1;
        g.moveTo(0, h / 2);
        g.lineTo(w, h / 2);
        g.stroke();
        return;
      }

      this.analizzatore.getByteTimeDomainData(this.campioni);
      g.strokeStyle = g.shadowColor = '#00ff88';
      g.lineWidth = 1.5;
      g.shadowBlur = 4;
      for (var i = 0; i < this.campioni.length; i++) {
        g.lineTo(i / this.campioni.length * w, this.campioni[i] / 128 * (h / 2));
      }
      g.stroke();
      g.shadowBlur = 0;
    }
  };

  /* ── Il plugin ──────────────────────────────────────────────────────── */

  // I nomi che si possono chiamare da fuori: il resto del prototipo è interno.
  var COMANDI = ['avvia', 'ferma', 'commuta', 'muto', 'tempo', 'ritmo', 'distruggi'];

  $.fn[NOME] = function (opzioni) {
    var argomenti = Array.prototype.slice.call(arguments, 1);
    var risposta;

    if (typeof opzioni === 'string') {
      if ($.inArray(opzioni, COMANDI) < 0) {
        $.error(NOME + ': comando sconosciuto "' + opzioni + '"');
      }
      this.each(function () {
        var macchina = $.data(this, NOME);
        if (!macchina) {
          $.error(NOME + ': "' + opzioni + '" chiamato prima di creare la macchina');
        }
        risposta = macchina[opzioni].apply(macchina, argomenti);
        return risposta === undefined; // una lettura si ferma al primo elemento
      });
      return risposta === undefined ? this : risposta;
    }

    return this.each(function () {
      if (!$.data(this, NOME)) {
        $.data(this, NOME, new Macchina(this, $.extend({}, $.fn[NOME].defaults, opzioni)));
      }
    });
  };

  $.fn[NOME].defaults = {
    bpm: 120,
    ritmo: [0, 2, 4, 6, 8, 10, 12, 14],
    strumenti: [
      'KICK', 'SNARE', 'HAT', 'TOM1', 'TOM2', 'CLAVE', 'COWBL', 'SHKR',
      'CLAP', 'RIM', 'CYMB', 'PERC', 'BASS1', 'BASS2', 'LEAD', 'PAD'
    ],
    colori: ['red', 'orange', 'yellow', 'white']
  };

  $.fn[NOME].utili = { intervallo: intervallo, etichetta: etichetta };

}(jQuery, window, document));
