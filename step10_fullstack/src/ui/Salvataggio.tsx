import { useEffect, useId, useRef, useState } from 'react';
import type { Ritmo } from '../../condiviso/schema.ts';
import type { Brano } from '../dominio/tipi.ts';
import { ErroreApi } from '../rete/api.ts';
import { useRicaricaRitmo, useSalvaRitmo } from '../rete/ganci.ts';
import { naviga } from '../rotte/navigazione.tsx';
import { versoRitmo } from '../rotte/rotte.ts';

interface Props {
  brano: Brano;
  ritmo: Ritmo | null;
  onRicaricato: (brano: Brano) => void;
}

export function Salvataggio({ brano, ritmo, onRicaricato }: Props) {
  const id = useId();
  const [nome, setNome] = useState(ritmo?.nome ?? '');
  /*
   * La versione da cui è partita questa modifica. Non si legge da `ritmo` al momento di salvare: la
   * cache si aggiorna da sola in secondo piano, e la versione nuova farebbe passare per aggiornata
   * una modifica nata su quella vecchia, cancellando in silenzio il lavoro di un'altra persona.
   */
  const [base, setBase] = useState(ritmo ? { id: ritmo.id, versione: ritmo.versione, nome: ritmo.nome } : null);
  const salva = useSalvaRitmo();
  const ricarica = useRicaricaRitmo();
  const conflitto = salva.error instanceof ErroreApi && salva.error.stato === 412;
  const eliminato = salva.error instanceof ErroreApi && salva.error.stato === 404;
  // Vale solo finché ciò che si vede è ciò che è stato inviato: la prossima modifica lo smentisce.
  const aggiornato = salva.isSuccess && salva.variables.dati.brano === brano && salva.variables.dati.nome === nome;
  // Il pulsante è solo aria-disabled, che non toglie il focus ma non ferma gli invii: il doppione si evita qui.
  const inCorso = useRef(false);
  const campo = useRef<HTMLInputElement>(null);
  const attuale = useRef({ nome, brano });
  useEffect(() => { attuale.current = { nome, brano }; });

  const invia = (partenza = base) => {
    if (inCorso.current) return;
    inCorso.current = true;
    salva.mutate({ base: partenza, dati: { nome, brano } }, {
      onSuccess: (salvato) => {
        setBase({ id: salvato.id, versione: salvato.versione, nome: salvato.nome });
        if (salvato.id === ritmo?.id) return;
        // Cambiare indirizzo monta un editor nuovo, con ciò che è stato inviato: le modifiche fatte durante
        // l'attesa andrebbero perse. Si resta qui, e a spostarsi sarà il salvataggio che le contiene. La bozza
        // conserva da sé il brano, non il nome.
        const branoAlSicuro = !ritmo || attuale.current.brano === brano;
        if (branoAlSicuro && attuale.current.nome === nome) naviga(versoRitmo(salvato.id));
      },
      onSettled: () => { inCorso.current = false; },
    });
  };

  const prendiVersioneServer = async (premuto: HTMLElement) => {
    if (!base) return;
    try {
      const altra = await ricarica(base.id);
      setBase({ id: altra.id, versione: altra.versione, nome: altra.nome });
      // Il nome non sta nella storia e Annulla non lo riporterebbe: se è stato cambiato qui, resta.
      setNome((scritto) => (scritto === base.nome ? altra.nome : scritto));
      onRicaricato(altra.brano);
      // Un invio partito durante la lettura perde qui il suo onSettled. Parte dalla versione vecchia, quindi il
      // server lo rifiuta: si può liberare il posto.
      salva.reset();
      inCorso.current = false;
      // L'avviso sparisce insieme al pulsante premuto: il focus finirebbe su body. Chi è già altrove ci resta.
      if (document.activeElement === premuto || document.activeElement === document.body) campo.current?.focus();
    } catch {
      // L'avviso di conflitto resta sullo schermo e il pulsante si può premere di nuovo.
    }
  };

  const salvaComeNuovo = () => {
    invia(null);
    // Come sopra: l'avviso sparisce appena parte la richiesta.
    campo.current?.focus();
  };

  return (
    <form
      className="salvataggio"
      onSubmit={(e) => {
        e.preventDefault();
        invia();
      }}
    >
      <label htmlFor={id}>Nome del ritmo</label>
      <input ref={campo} id={id} type="text" value={nome} required maxLength={60} onChange={(e) => setNome(e.currentTarget.value)} />
      <button type="submit" aria-disabled={salva.isPending}>{base ? 'Salva modifiche' : 'Salva nella libreria'}</button>
      {/* La regione esiste già quando il testo cambia: è la condizione perché venga annunciato. */}
      <p role="status" className="nota">{salva.isPending ? 'Salvataggio in corso' : aggiornato ? 'Salvato' : ''}</p>
      {conflitto && (
        <p className="errore" role="alert">
          Qualcuno ha modificato questo ritmo dopo che lo hai aperto. Le tue modifiche sono ancora qui.{' '}
          <button type="button" onClick={(e) => void prendiVersioneServer(e.currentTarget)}>Carica l'altra versione</button>{' '}
          Con Annulla ritrovi la tua; il nome che hai scritto resta.
        </p>
      )}
      {eliminato && (
        <p className="errore" role="alert">
          Questo ritmo è stato eliminato dopo che lo hai aperto. Le tue modifiche sono ancora qui.{' '}
          <button type="button" onClick={salvaComeNuovo}>Salva come nuovo</button>
        </p>
      )}
      {salva.error && !conflitto && !eliminato && <p className="errore" role="alert">{descrivi(salva.error)}</p>}
    </form>
  );
}

function descrivi(errore: Error): string {
  if (!(errore instanceof ErroreApi)) return 'Il server non risponde. Le modifiche sono ancora qui: riprova fra poco.';
  const dettagli = errore.problemi.map((p) => p.messaggio).join('. ');
  return dettagli ? `${errore.message}: ${dettagli}` : errore.message;
}
