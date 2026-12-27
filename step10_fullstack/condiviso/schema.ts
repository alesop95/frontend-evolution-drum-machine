import { z } from 'zod';
import { BPM_MAX, BPM_MIN, PASSI, SWING_MAX, VOCI, type Brano } from '../src/dominio/tipi.ts';

/*
 * Lo stesso schema controlla ciò che il server riceve, ciò che il client riceve e ciò che si rilegge
 * da localStorage. Il tipo da solo non basterebbe: a runtime non esiste più.
 */
const schemaTraccia = z.strictObject({
  voce: z.enum(VOCI),
  passi: z.array(z.literal([0, 1, 2])).length(PASSI).readonly(),
  volume: z.number().min(0).max(1),
  muta: z.boolean(),
});

/*
 * `satisfies` lega lo schema al dominio: se Brano acquista un campo e lo schema no, la build si ferma
 * qui. Il contrario non si nota: uno schema che chiede un campo in più produce ancora un Brano valido.
 */
export const schemaBrano = z.strictObject({
  bpm: z.int().min(BPM_MIN).max(BPM_MAX),
  swing: z.number().min(0).max(SWING_MAX),
  tracce: z.array(schemaTraccia).readonly().refine(
    (tracce) => tracce.length === VOCI.length && tracce.every((t, i) => t.voce === VOCI[i]),
    { error: `Servono le voci ${VOCI.join(', ')}, in quest'ordine` },
  ),
}) satisfies z.ZodType<Brano>;

export const schemaNuovoRitmo = z.strictObject({
  nome: z.string().trim().min(1, { error: 'Il nome non può essere vuoto' }).max(60, { error: 'Al massimo 60 caratteri' }),
  brano: schemaBrano,
});

export const schemaVoceElenco = z.object({
  id: z.uuid(),
  nome: z.string(),
  versione: z.int().positive(),
  aggiornato: z.iso.datetime(),
});

/* L'elenco porta al massimo queste voci, le più recenti. Il client lo dice quando il tetto è raggiunto. */
export const ELENCO_MASSIMO = 200;
export const schemaElenco = z.array(schemaVoceElenco);
export const schemaRitmo = schemaVoceElenco.extend({ brano: schemaBrano });

export const schemaErrore = z.object({
  titolo: z.string(),
  problemi: z.array(z.object({ percorso: z.string(), messaggio: z.string() })).default([]),
});

export type NuovoRitmo = z.infer<typeof schemaNuovoRitmo>;
export type VoceElenco = z.infer<typeof schemaVoceElenco>;
export type Ritmo = z.infer<typeof schemaRitmo>;
export type Errore = z.infer<typeof schemaErrore>;

export const problemiDi = (errore: z.ZodError): Errore['problemi'] =>
  errore.issues.map((p) => ({ percorso: p.path.join('.'), messaggio: p.message }));
