/* Il temporizzatore obbedisce al modello: nessuno lo avvia o lo ferma a mano. */
var Tamburo = Tamburo || {};

(function (Tamburo, _, Backbone) {
  'use strict';

  Tamburo.Orologio = function (macchina) {
    this.macchina = macchina;
    this.listenTo(macchina, 'change:inRiproduzione change:tempo', this.regola);
  };

  _.extend(Tamburo.Orologio.prototype, Backbone.Events, {
    regola: function () {
      var macchina = this.macchina;
      clearInterval(this.timer);
      this.timer = null;
      if (macchina.get('inRiproduzione')) {
        this.timer = setInterval(function () { macchina.avanza(); }, Math.round(60000 / macchina.get('tempo')));
      }
    },

    spegni: function () {
      this.stopListening();
      clearInterval(this.timer);
      this.timer = null;
    }
  });
}(Tamburo, _, Backbone));
