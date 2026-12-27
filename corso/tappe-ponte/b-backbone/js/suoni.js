/* Sintesi della tappa 0. Annuncia "acceso" quando nasce il contesto audio. */
var Tamburo = Tamburo || {};

(function (Tamburo, _, Backbone) {
  'use strict';

  Tamburo.Suoni = function () {
    this.contesto = null;
    this.analizzatore = null;
    this.campioni = null;
  };

  _.extend(Tamburo.Suoni.prototype, Backbone.Events, {
    /* Va chiamato dentro un gesto dell'utente, o il browser tiene il contesto sospeso. */
    accendi: function () {
      if (!this.contesto) {
        this.contesto = new AudioContext();
        this.analizzatore = this.contesto.createAnalyser();
        this.analizzatore.fftSize = 1024;
        this.analizzatore.connect(this.contesto.destination);
        this.campioni = new Uint8Array(this.analizzatore.frequencyBinCount);
        this.trigger('acceso');
      }
      if (this.contesto.state === 'suspended') { this.contesto.resume(); }
      return this.contesto;
    },

    /* null finché l'audio non è acceso */
    onda: function () {
      if (!this.analizzatore) { return null; }
      this.analizzatore.getByteTimeDomainData(this.campioni);
      return this.campioni;
    },

    suona: function (indice) {
      var c = this.accendi();
      var uscita = c.createGain();
      uscita.connect(this.analizzatore);
      [cassa, rullante, piatto, mani][Math.floor(indice / 4)](c, uscita, c.currentTime);
    }
  });

  function rumore(c, durata) {
    var lunghezza = c.sampleRate * durata;
    var buffer = c.createBuffer(1, lunghezza, c.sampleRate);
    var dati = buffer.getChannelData(0);
    for (var i = 0; i < lunghezza; i++) { dati[i] = Math.random() * 2 - 1; }
    var sorgente = c.createBufferSource();
    sorgente.buffer = buffer;
    return sorgente;
  }

  function decadimento(c, volume, inizio, durata) {
    var g = c.createGain();
    g.gain.setValueAtTime(volume, inizio);
    g.gain.exponentialRampToValueAtTime(0.001, inizio + durata);
    return g;
  }

  function filtro(c, tipo, frequenza) {
    var f = c.createBiquadFilter();
    f.type = tipo;
    f.frequency.value = frequenza;
    return f;
  }

  function cassa(c, uscita, ora) {
    var osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, ora);
    osc.frequency.exponentialRampToValueAtTime(50, ora + 0.15);
    uscita.gain.setValueAtTime(0, ora);
    uscita.gain.linearRampToValueAtTime(0.9, ora + 0.005);
    uscita.gain.exponentialRampToValueAtTime(0.001, ora + 0.35);
    osc.connect(uscita);
    osc.start(ora);
    osc.stop(ora + 0.4);
  }

  function rullante(c, uscita, ora) {
    var pelle = rumore(c, 0.15), inviluppoPelle = decadimento(c, 0.8, ora, 0.18);
    var osc = c.createOscillator(), inviluppoOsc = decadimento(c, 0.5, ora, 0.06);
    osc.type = 'triangle';
    osc.frequency.value = 180;
    pelle.connect(inviluppoPelle);
    inviluppoPelle.connect(uscita);
    osc.connect(inviluppoOsc);
    inviluppoOsc.connect(uscita);
    pelle.start(ora);
    pelle.stop(ora + 0.2);
    osc.start(ora);
    osc.stop(ora + 0.1);
  }

  function piatto(c, uscita, ora) {
    var sorgente = rumore(c, 0.05);
    var alti = filtro(c, 'highpass', 7000), inviluppo = decadimento(c, 0.7, ora, 0.05);
    sorgente.connect(alti);
    alti.connect(inviluppo);
    inviluppo.connect(uscita);
    sorgente.start(ora);
    sorgente.stop(ora + 0.06);
  }

  function mani(c, uscita, ora) {
    for (var k = 0; k < 3; k++) {
      var quando = ora + k * 0.012;
      var sorgente = rumore(c, 0.04);
      var banda = filtro(c, 'bandpass', 1200), inviluppo = decadimento(c, 0.5, quando, 0.1);
      banda.Q.value = 0.7;
      sorgente.connect(banda);
      banda.connect(inviluppo);
      inviluppo.connect(uscita);
      sorgente.start(quando);
      sorgente.stop(quando + 0.12);
    }
  }
}(Tamburo, _, Backbone));
