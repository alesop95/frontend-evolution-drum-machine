/* Lo stato e le sue regole. Nessun riferimento al DOM: si prova anche in Node. */
var Tamburo = Tamburo || {};

(function (Tamburo, _, Backbone) {
  'use strict';

  var NOMI = [
    'KICK', 'SNARE', 'HAT', 'TOM1', 'TOM2', 'CLAVE', 'COWBL', 'SHKR',
    'CLAP', 'RIM', 'CYMB', 'PERC', 'BASS1', 'BASS2', 'LEAD', 'PAD'
  ];
  var MOTIVO = [0, 2, 4, 6, 8, 10, 12, 14];

  Tamburo.Passo = Backbone.Model.extend({
    defaults: {
      indice: 0,
      nome: '',
      acceso: false,
      attivo: false,     // la testina è qui
      rotazione: -30     // gradi della manopola
    },

    inverti: function () {
      this.set('acceso', !this.get('acceso'));
    },

    /* "change:acceso" dice che cosa è cambiato, non perché: anche il muto lo provoca.
       L'anteprima sonora vuole solo il gesto, che ha quindi un evento suo. */
    tocca: function () {
      this.inverti();
      this.trigger('tocco', this);
    },

    ruota: function (delta) {
      this.set('rotazione', Math.max(-150, Math.min(150, this.get('rotazione') + delta)));
    }
  });

  Tamburo.Passi = Backbone.Collection.extend({
    model: Tamburo.Passo,

    /* Sedici set, ma emettono solo i passi il cui valore cambia: al più due. */
    segnaAttivo: function (indice) {
      this.each(function (passo) {
        passo.set('attivo', passo.get('indice') === indice);
      });
    },

    accendi: function (valori) {
      this.each(function (passo, i) { passo.set('acceso', valori[i]); });
    },

    spegni: function () {
      this.invoke('set', 'acceso', false);
    }
  });

  Tamburo.Macchina = Backbone.Model.extend({
    defaults: {
      tempo: 120,
      muto: false,
      inRiproduzione: false,
      passoAttivo: 0,    // -1: nessuno
      audioAttivo: false,
      avviata: false     // è partita almeno una volta
    },

    initialize: function () {
      this.passi = new Tamburo.Passi(_.map(NOMI, function (nome, i) {
        return { indice: i, nome: nome, acceso: _.contains(MOTIVO, i) };
      }));
      this.passi.segnaAttivo(this.get('passoAttivo'));

      this.on('change:passoAttivo', function (macchina, indice) {
        this.passi.segnaAttivo(indice);
      }, this);
      this.on('change:muto', this._applicaMuto, this);
    },

    /* Riceve gli attributi come sarebbero dopo il set; un valore restituito è l'errore. */
    validate: function (attr) {
      if (!_.isFinite(attr.tempo) || attr.tempo < 60 || attr.tempo > 200) {
        return 'tempo fuori da 60-200: ' + attr.tempo;
      }
      if (attr.passoAttivo < -1 || attr.passoAttivo >= NOMI.length) {
        return 'passo inesistente: ' + attr.passoAttivo;
      }
    },

    cambiaTempo: function (valore) {
      return this.set('tempo', parseInt(valore, 10), { validate: true });
    },

    /* passoAttivo sta prima di inRiproduzione di proposito: gli eventi escono in
       quest'ordine, e al contrario chi ascolta inRiproduzione leggerebbe ancora il
       passo iniziale. A schermo non si vedrebbe: il browser disegna a eventi finiti. */
    alternaRiproduzione: function () {
      this.set({
        passoAttivo: -1,
        inRiproduzione: !this.get('inRiproduzione'),
        avviata: true
      });
    },

    alternaMuto: function () {
      this.set('muto', !this.get('muto'));
    },

    avanza: function () {
      this.set('passoAttivo', (this.get('passoAttivo') + 1) % this.passi.length);
    },

    /* Collection.at(-1) restituisce l'ultimo elemento: il caso "nessuno" va escluso qui. */
    passoDaSuonare: function () {
      var indice = this.get('passoAttivo');
      if (indice < 0 || this.get('muto')) { return null; }
      var passo = this.passi.at(indice);
      return passo.get('acceso') ? passo : null;
    },

    messaggio: function () {
      if (this.get('inRiproduzione')) { return 'Playing at ' + this.get('tempo') + ' BPM'; }
      if (this.get('avviata')) { return 'Stopped'; }
      return this.get('audioAttivo') ? 'Web Audio API active' : 'Click PLAY to start';
    },

    /* Come nella tappa 0: il muto mette da parte il ritmo e lo ripristina intero. */
    _applicaMuto: function (macchina, muto) {
      if (muto) {
        this._messiDaParte = this.passi.pluck('acceso');
        this.passi.spegni();
      } else {
        this.passi.accendi(this._messiDaParte);
      }
    }
  });
}(Tamburo, _, Backbone));
