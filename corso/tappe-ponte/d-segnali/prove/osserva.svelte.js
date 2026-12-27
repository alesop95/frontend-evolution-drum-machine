import { flushSync } from 'svelte';

/* Sedici effetti, uno per passo, come i sedici componenti della pagina: annota quali si rieseguono. */
export function osservaPassi(macchina) {
  const risvegliati = [];
  const smonta = $effect.root(() => {
    for (let i = 0; i < 16; i++) {
      $effect(() => {
        void macchina.passi[i];
        risvegliati.push(i);
      });
    }
  });
  return { risvegliati, smonta, scarica: flushSync };
}
