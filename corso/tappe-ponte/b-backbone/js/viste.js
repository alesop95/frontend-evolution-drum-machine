/* Ogni vista possiede un elemento e ascolta soltanto ciò che mostra. */
var Tamburo = Tamburo || {};

(function (Tamburo, $, _, Backbone) {
  'use strict';

  var COLORI = ['red', 'orange', 'yellow', 'white'];

  Tamburo.VistaPasso = Backbone.View.extend({
    className: function () {
      return 'step ' + COLORI[Math.floor(this.model.get('indice') / 4)] + '-step';
    },
    attributes: function () {
      var indice = this.model.get('indice');
      return { 'step-number': indice, 'tune-index': indice };
    },
    template: _.template($('#modello-passo').html()),
    events: { 'click': 'tocca' },

    initialize: function () {
      this.listenTo(this.model, 'change:acceso', this.mostraAcceso);
      this.listenTo(this.model, 'change:attivo', this.mostraAttivo);
    },

    render: function () {
      this.$el.html(this.template(this.model.toJSON()));
      this.$punto = this.$('.dot');
      this.mostraAcceso();
      this.mostraAttivo();
      return this;
    },

    mostraAcceso: function () { this.$punto.toggleClass('clicked', this.model.get('acceso')); },
    mostraAttivo: function () { this.$el.toggleClass('active-step', this.model.get('attivo')); },

    tocca: function () { this.model.tocca(); }
  });

  Tamburo.VistaCanale = Backbone.View.extend({
    className: 'tune',
    template: _.template($('#modello-canale').html()),
    events: { 'mousedown .knob': 'afferra' },

    initialize: function (opzioni) {
      this.macchina = opzioni.macchina;
      this.listenTo(this.model, 'change:attivo', this.mostraSpia);
      this.listenTo(this.macchina, 'change:inRiproduzione', this.mostraSpia);
      this.listenTo(this.model, 'change:rotazione', this.mostraRotazione);
    },

    render: function () {
      this.$el.html(this.template(this.model.toJSON()));
      this.$spia = this.$('.light');
      this.$linea = this.$('.line');
      this.mostraSpia();
      return this;
    },

    mostraSpia: function () {
      this.$spia.toggleClass('light-on', this.model.get('attivo') && this.macchina.get('inRiproduzione'));
    },

    mostraRotazione: function () {
      this.$linea.css('transform', 'translateX(-50%) rotate(' + this.model.get('rotazione') + 'deg)');
    },

    /* Il trascinamento esce dalla manopola, quindi si ascolta il documento, ma solo mentre dura. */
    afferra: function (evento) {
      var passo = this.model, y = evento.clientY;
      evento.preventDefault();
      $(document)
        .on('mousemove.' + this.cid, function (e) {
          passo.ruota(y - e.clientY);
          y = e.clientY;
        })
        .on('mouseup.' + this.cid, _.bind(this.lascia, this));
    },

    lascia: function () { $(document).off('.' + this.cid); },

    /* stopListening non conosce i gestori registrati su document. */
    remove: function () {
      this.lascia();
      return Backbone.View.prototype.remove.call(this);
    }
  });

  Tamburo.VistaTrasporto = Backbone.View.extend({
    events: {
      'click #icon': 'alternaMuto',
      'click #play-stop': 'alternaRiproduzione',
      'input #bpm-range': 'cambiaTempo'
    },

    initialize: function () {
      this.listenTo(this.model, 'change:muto', this.mostraMuto);
      this.listenTo(this.model, 'change:inRiproduzione', this.mostraTasto);
      this.listenTo(this.model, 'change:inRiproduzione change:passoAttivo', this.mostraContatore);
      this.listenTo(this.model, 'change:tempo invalid', this.mostraTempo);
    },

    render: function () {
      this.mostraMuto();
      this.mostraTasto();
      this.mostraContatore();
      this.mostraTempo();
      return this;
    },

    mostraMuto: function () {
      var muto = this.model.get('muto');
      this.$('#icon').toggleClass('muted-icon', muto).text(muto ? '🔇' : '🔊');
    },

    mostraTasto: function () {
      var suona = this.model.get('inRiproduzione');
      this.$('#play-stop').toggleClass('playing', suona).text(suona ? '■ STOP' : '▶ PLAY');
    },

    mostraContatore: function () {
      var numero = this.model.get('passoAttivo') + 1;
      this.$('#step-display').text(
        this.model.get('inRiproduzione') ? 'STEP ' + (numero < 10 ? '0' : '') + numero : 'STEP —'
      );
    },

    /* Anche su "invalid": il cursore torna al valore che il modello ha conservato. */
    mostraTempo: function () {
      this.$('#bpm-range').val(this.model.get('tempo'));
      this.$('#bpm-display').text(this.model.get('tempo'));
    },

    alternaMuto: function () { this.model.alternaMuto(); },
    alternaRiproduzione: function () { this.model.alternaRiproduzione(); },
    cambiaTempo: function (evento) { this.model.cambiaTempo(evento.target.value); }
  });

  Tamburo.VistaStato = Backbone.View.extend({
    initialize: function () {
      this.listenTo(this.model, 'change:inRiproduzione change:tempo change:audioAttivo', this.render);
    },

    render: function () {
      this.$('#audio-dot').toggleClass('active', this.model.get('audioAttivo'));
      this.$('#status-text').text(this.model.messaggio());
      return this;
    }
  });

  /* Sessanta disegni al secondo da un segnale continuo: qui gli eventi non servono. */
  Tamburo.VistaOscilloscopio = Backbone.View.extend({
    initialize: function (opzioni) {
      this.suoni = opzioni.suoni;
      this.pennello = this.el.getContext('2d');
      $(window).on('resize.' + this.cid, _.bind(this.misura, this));
      this.misura();
    },

    misura: function () {
      this.el.width = this.el.offsetWidth;
      this.el.height = this.el.offsetHeight;
    },

    render: function () {
      this.fotogramma = requestAnimationFrame(_.bind(this.render, this));
      this.disegna(this.suoni.onda());
      return this;
    },

    disegna: function (onda) {
      var p = this.pennello, w = this.el.width, h = this.el.height;
      p.clearRect(0, 0, w, h);
      p.beginPath();
      if (!onda) {
        p.strokeStyle = '#1a3a2a';
        p.lineWidth = 1;
        p.moveTo(0, h / 2);
        p.lineTo(w, h / 2);
        p.stroke();
        return;
      }
      p.strokeStyle = p.shadowColor = '#00ff88';
      p.lineWidth = 1.5;
      p.shadowBlur = 4;
      for (var i = 0; i < onda.length; i++) {
        p.lineTo((i / onda.length) * w, ((onda[i] - 128) / 128) * (h / 2) + h / 2);
      }
      p.stroke();
      p.shadowBlur = 0;
    },

    remove: function () {
      cancelAnimationFrame(this.fotogramma);
      $(window).off('.' + this.cid);
      return Backbone.View.prototype.remove.call(this);
    }
  });

  /* Compone le altre viste e risponde della loro fine. */
  Tamburo.VistaMacchina = Backbone.View.extend({
    initialize: function (opzioni) {
      this.suoni = opzioni.suoni;
      this.figlie = [];
    },

    render: function () {
      var $canali = this.$('#tunes'), $barra = this.$('#bar');

      this.model.passi.each(function (passo, i) {
        if (i > 0 && i % 4 === 0) { $barra.append('<div class="step-separator"></div>'); }
        $canali.append(this.aggiungi(new Tamburo.VistaCanale({ model: passo, macchina: this.model })).el);
        $barra.append(this.aggiungi(new Tamburo.VistaPasso({ model: passo })).el);
      }, this);

      this.aggiungi(new Tamburo.VistaTrasporto({ el: this.$('#controls'), model: this.model }));
      this.aggiungi(new Tamburo.VistaStato({ el: this.$('#status-bar'), model: this.model }));
      this.aggiungi(new Tamburo.VistaOscilloscopio({ el: this.$('#oscilloscope'), suoni: this.suoni }));
      return this;
    },

    aggiungi: function (vista) {
      this.figlie.push(vista);
      return vista.render();
    },

    remove: function () {
      _.invoke(this.figlie, 'remove');
      this.figlie = [];
      return Backbone.View.prototype.remove.call(this);
    }
  });
}(Tamburo, jQuery, _, Backbone));
