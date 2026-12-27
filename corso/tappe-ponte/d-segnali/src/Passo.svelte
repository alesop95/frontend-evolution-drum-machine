<script>
  import { COLORI, PASSI_PER_GRUPPO } from './regole.js';

  let { macchina, indice } = $props();

  const colore = $derived(COLORI[Math.floor(indice / PASSI_PER_GRUPPO)]);
</script>

<!--
  Il compilatore segnala che un div cliccabile non si usa da tastiera, e ha ragione. L'HTML qui è
  quello della tappa 0 per contratto; il modulo 16 e la tappa 9 usano bottoni veri.
-->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  class={['step', `${colore}-step`, { 'active-step': indice === macchina.corrente }]}
  onclick={() => macchina.alternaPasso(indice)}
>
  <div class={['dot', { clicked: macchina.passi[indice] }]}></div>
</div>
