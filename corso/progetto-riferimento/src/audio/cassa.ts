/* La cassa in numeri: li leggono la versione a nodi in sintesi.ts e quella calcolata qui sotto. */
export const CASSA = { da: 150, a: 48, discesa: 0.12, attacco: 0.003, durata: 0.38 } as const;

const SILENZIO = 0.0001;

/*
 * Valore della cassa `t` secondi dopo il colpo. Funzione pura e senza memoria: la fase si ricava dal
 * tempo, integrando la frequenza che scende, e non si accumula da un campione all'altro.
 */
export function campioneCassa(t: number, guadagno: number): number {
  if (t < 0 || t >= CASSA.durata || guadagno <= SILENZIO) return 0;
  const { da, a, discesa, attacco, durata } = CASSA;

  const rapporto = a / da;
  const inDiscesa = Math.min(t, discesa);
  const cicli = (da * discesa * (rapporto ** (inDiscesa / discesa) - 1)) / Math.log(rapporto) + a * (t - inDiscesa);

  const ampiezza = t < attacco
    ? SILENZIO + (guadagno - SILENZIO) * (t / attacco)
    : guadagno * (SILENZIO / guadagno) ** ((t - attacco) / (durata - attacco));
  return ampiezza * Math.sin(2 * Math.PI * cicli);
}
