import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { ELENCO_MASSIMO, schemaRitmo, type NuovoRitmo, type Ritmo, type VoceElenco } from '../condiviso/schema.ts';

/*
 * Le migrazioni si applicano in ordine e non si modificano dopo il rilascio: chi ha già un database
 * ha eseguito quelle vecchie com'erano. user_version ricorda quante ne ha viste il file.
 */
const MIGRAZIONI = [
  `CREATE TABLE ritmi (
     id TEXT PRIMARY KEY,
     nome TEXT NOT NULL,
     brano TEXT NOT NULL,
     versione INTEGER NOT NULL,
     aggiornato TEXT NOT NULL
   ) STRICT`,
  'CREATE INDEX ritmi_aggiornato ON ritmi (aggiornato DESC)',
];

export type EsitoScrittura =
  | { readonly esito: 'ok'; readonly ritmo: Ritmo }
  | { readonly esito: 'assente' }
  | { readonly esito: 'conflitto'; readonly versione: number };

export class ArchivioRitmi {
  #db: DatabaseSync;
  #adesso: () => Date;

  constructor(percorso: string, adesso: () => Date = () => new Date()) {
    this.#db = new DatabaseSync(percorso);
    this.#adesso = adesso;
    try {
      this.#migra();
    } catch (errore) {
      // Chiudere annulla la transazione rimasta aperta e libera il file.
      this.#db.close();
      throw errore;
    }
  }

  #migra(): void {
    const riga = this.#db.prepare('PRAGMA user_version').get();
    const fatte = Number(riga?.['user_version'] ?? 0);
    for (const [i, sql] of MIGRAZIONI.entries()) {
      if (i < fatte) continue;
      // Schema e contatore cambiano insieme oppure non cambiano: una migrazione a metà non esiste.
      this.#db.exec(`BEGIN; ${sql}; PRAGMA user_version = ${i + 1}; COMMIT`);
    }
  }

  elenca(): VoceElenco[] {
    return this.#db
      .prepare('SELECT id, nome, versione, aggiornato FROM ritmi ORDER BY aggiornato DESC, id LIMIT ?')
      .all(ELENCO_MASSIMO) as unknown as VoceElenco[];
  }

  trova(id: string): Ritmo | null {
    // Il segnaposto separa il comando dai dati: un id con apici resta un testo e non diventa SQL.
    const riga = this.#db.prepare('SELECT * FROM ritmi WHERE id = ?').get(id);
    return riga ? this.#ritmo(riga) : null;
  }

  #ritmo(riga: Record<string, unknown>): Ritmo {
    return schemaRitmo.parse({ ...riga, brano: JSON.parse(String(riga['brano'])) });
  }

  crea({ nome, brano }: NuovoRitmo): Ritmo {
    const ritmo: Ritmo = { id: randomUUID(), nome, brano, versione: 1, aggiornato: this.#adesso().toISOString() };
    this.#db
      .prepare('INSERT INTO ritmi (id, nome, brano, versione, aggiornato) VALUES (?, ?, ?, ?, ?)')
      .run(ritmo.id, nome, JSON.stringify(brano), ritmo.versione, ritmo.aggiornato);
    return ritmo;
  }

  /*
   * Il confronto della versione sta nella WHERE, nello stesso comando che scrive: leggere prima e
   * scrivere poi lascerebbe fra i due un istante in cui un altro processo può inserirsi. Per lo stesso
   * motivo RETURNING consegna la riga appena scritta: rileggerla darebbe, a volte, quella di un altro.
   */
  aggiorna(id: string, attesa: number, { nome, brano }: NuovoRitmo): EsitoScrittura {
    const scritta = this.#db
      .prepare('UPDATE ritmi SET nome = ?, brano = ?, versione = versione + 1, aggiornato = ? WHERE id = ? AND versione = ? RETURNING *')
      .get(nome, JSON.stringify(brano), this.#adesso().toISOString(), id, attesa);
    if (scritta) return { esito: 'ok', ritmo: this.#ritmo(scritta) };
    const attuale = this.trova(id);
    // La risposta a un salvataggio riuscito può perdersi: chi riprova chiede ciò che è già scritto, non è un conflitto.
    if (attuale?.versione === attesa + 1 && attuale.nome === nome && JSON.stringify(attuale.brano) === JSON.stringify(brano)) {
      return { esito: 'ok', ritmo: attuale };
    }
    return attuale ? { esito: 'conflitto', versione: attuale.versione } : { esito: 'assente' };
  }

  elimina(id: string): boolean {
    return this.#db.prepare('DELETE FROM ritmi WHERE id = ?').run(id).changes === 1;
  }

  chiudi(): void {
    this.#db.close();
  }
}
