<script>
  let { macchina, indice, nome } = $props();

  let rotazione = $state(0);

  function trascina(evento) {
    evento.preventDefault();
    let y = evento.clientY;
    const muovi = (e) => {
      rotazione = Math.max(-150, Math.min(150, rotazione + y - e.clientY));
      y = e.clientY;
    };
    // Gli ascoltatori globali esistono solo durante il trascinamento.
    window.addEventListener('mousemove', muovi);
    window.addEventListener('mouseup', () => window.removeEventListener('mousemove', muovi), { once: true });
  }
</script>

<div class="tune">
  <div class={['light', 'tune-element', { 'light-on': macchina.inRiproduzione && indice === macchina.corrente }]}></div>
  <div class="label tune-element">{nome}</div>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="knob tune-element" onmousedown={trascina}>
    <div class="line tune-element" style:transform={`translateX(-50%) rotate(${rotazione}deg)`}></div>
  </div>
</div>
