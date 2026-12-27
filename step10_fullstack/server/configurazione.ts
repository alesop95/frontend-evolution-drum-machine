import { z } from 'zod';

/*
 * L'ambiente è un ingresso esterno come gli altri: si valida una volta, all'avvio. Un processo che
 * non parte si nota subito, uno che parte con una porta sbagliata si scopre in produzione.
 */
const schemaAmbiente = z.object({
  // Solo cifre: la conversione di z.coerce leggerebbe una variabile vuota come 0, cioè una porta a caso.
  PORTA: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(0).max(65535)).default(3009),
  // Solo la macchina locale, se non si chiede altro: esporre il servizio è una scelta esplicita.
  INDIRIZZO: z.string().min(1).default('127.0.0.1'),
  // I nomi con cui si raggiunge il servizio, senza schema né porta. Un IPv6 va fra parentesi quadre, come in Host.
  NOMI: z.string().toLowerCase().transform((testo) => testo.split(',').map((nome) => nome.trim()))
    .pipe(z.array(z.string().regex(/^([a-z0-9.-]+|\[[0-9a-f:.]+\])$/))).default(['localhost', '127.0.0.1', '[::1]']),
  PERCORSO_DATI: z.string().min(1).default('dati/ritmi.sqlite'),
});

export interface Configurazione {
  readonly porta: number;
  readonly indirizzo: string;
  readonly nomi: readonly string[];
  readonly percorsoDati: string;
}

export function leggiConfigurazione(ambiente: Record<string, string | undefined>): Configurazione {
  const esito = schemaAmbiente.safeParse(ambiente);
  if (!esito.success) {
    // Si nominano le variabili, mai i valori: i messaggi finiscono nei registri.
    const nomi = esito.error.issues.map((p) => p.path.join('.')).join(', ');
    throw new Error(`Variabili d'ambiente non valide: ${nomi}`);
  }
  const { PORTA, INDIRIZZO, NOMI, PERCORSO_DATI } = esito.data;
  return { porta: PORTA, indirizzo: INDIRIZZO, nomi: NOMI, percorsoDati: PERCORSO_DATI };
}
