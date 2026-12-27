/* Crea gli oggetti e collega il modello al suono. */
jQuery(function () {
  'use strict';

  var macchina = new Tamburo.Macchina();
  var suoni = new Tamburo.Suoni();
  var orologio = new Tamburo.Orologio(macchina);

  suoni.on('acceso', function () { macchina.set('audioAttivo', true); });

  /* Gli eventi sono sincroni: siamo ancora dentro il gesto dell'utente, come serve all'audio. */
  macchina.on('change:inRiproduzione change:muto', function () { suoni.accendi(); });

  macchina.on('change:passoAttivo', function () {
    var passo = macchina.passoDaSuonare();
    if (passo) { suoni.suona(passo.get('indice')); }
  });

  /* L'evento nasce sul passo e la collezione lo inoltra. */
  macchina.passi.on('tocco', function (passo) {
    suoni.accendi();
    if (passo.get('acceso')) { suoni.suona(passo.get('indice')); }
  });

  var vista = new Tamburo.VistaMacchina({ el: '#drum-machine', model: macchina, suoni: suoni }).render();

  /* Per l'esperimento guidato: dalla console si interroga la macchina viva. */
  window.tamburo = { macchina: macchina, suoni: suoni, orologio: orologio, vista: vista };
});
