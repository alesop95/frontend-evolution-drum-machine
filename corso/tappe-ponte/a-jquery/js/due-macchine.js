$(function () {
  var $prima = $('.drum-machine');
  var $seconda = $prima.clone().insertAfter($prima);

  $prima.drumMachine();
  $seconda.drumMachine({ bpm: 90, ritmo: [0, 3, 6, 10, 12] });
});
