/** @type {import('next').NextConfig} */
const nextConfig = {
  /*
   * output: 'export' abilita Static Site Generation pura:
   * next build produce una cartella /out con file HTML statici
   * deployabili su qualsiasi CDN senza server Node.js.
   *
   * Rimuovere questa opzione per abilitare SSR dinamico e ISR,
   * che richiedono un server Next.js in esecuzione.
   *
   * La drum machine usa 'export' per la dimostrazione SSG.
   * Il README spiega come passare a ISR.
   */
  output: 'export',
};

export default nextConfig;
