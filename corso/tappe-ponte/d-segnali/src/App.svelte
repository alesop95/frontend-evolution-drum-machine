<script>
  import { PASSI_PER_GRUPPO, STRUMENTI } from './regole.js';
  import { oscilloscopio } from './oscilloscopio.js';
  import Canale from './Canale.svelte';
  import Passo from './Passo.svelte';

  let { macchina, audio } = $props();

  /*
   * Le dipendenze non si elencano: sono i segnali letti durante l'esecuzione. Da fermo l'effetto
   * legge solo inRiproduzione, quindi il cursore del tempo non lo risveglia.
   */
  $effect(() => {
    if (!macchina.inRiproduzione) return;
    const orologio = setInterval(() => macchina.avanza(), macchina.intervallo);
    return () => clearInterval(orologio);
  });
</script>

<header class="page-header">
  <h1>Drum Machine</h1>
  <p>ACTM Course — Classic Frontend &nbsp;|&nbsp; HTML · CSS · JavaScript</p>
</header>

<div id="drum-machine">
  <div id="controls">
    <div id="controls-left">
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <span id="icon" class={{ 'muted-icon': macchina.muta }} title="Toggle mute" onclick={() => macchina.alternaMuto()}>
        {macchina.muta ? '🔇' : '🔊'}
      </span>
      <button id="play-stop" class={{ playing: macchina.inRiproduzione }} onclick={() => macchina.alternaRiproduzione()}>
        {macchina.inRiproduzione ? '■ STOP' : '▶ PLAY'}
      </button>
      <span class="control-label">BPM</span>
      <input type="range" id="bpm-range" min="60" max="200" step="1" bind:value={macchina.bpm}>
      <span id="bpm-display">{macchina.bpm}</span>
    </div>
    <span id="step-display">{macchina.contatore}</span>
  </div>

  <div id="tunes">
    {#each STRUMENTI as nome, indice}
      <Canale {macchina} {indice} {nome} />
    {/each}
  </div>

  <div id="bar">
    {#each STRUMENTI as _, indice}
      {#if indice > 0 && indice % PASSI_PER_GRUPPO === 0}
        <div class="step-separator"></div>
      {/if}
      <Passo {macchina} {indice} />
    {/each}
  </div>

  <div id="oscilloscope-container">
    <span class="canvas-label">Oscilloscope</span>
    <canvas id="oscilloscope" {@attach oscilloscopio(audio)}></canvas>
  </div>

  <div id="status-bar">
    <span><span class={['status-dot', { active: macchina.audioPronto }]} id="audio-dot"></span>Web Audio API</span>
    <span id="status-text">{macchina.messaggio}</span>
    <span>ACTM · Svelte 5 · Signals</span>
  </div>
</div>
