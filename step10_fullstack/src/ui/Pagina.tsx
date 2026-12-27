import type { ReactElement, ReactNode } from 'react';
import type { MotoreAudio } from '../audio/motore.ts';
import type { Bozza } from '../dominio/archivio.ts';
import { ErroreApi } from '../rete/api.ts';
import { useRitmo } from '../rete/ganci.ts';
import { Collegamento, segnaVistaNuova, usePercorso } from '../rotte/navigazione.tsx';
import { analizza } from '../rotte/rotte.ts';
import { Editor } from './Editor.tsx';
import { Titolo } from './Titolo.tsx';

interface Props {
  motore: MotoreAudio;
  bozza: Bozza;
}

/*
 * key dà a ogni ritmo il proprio editor: cambiando rotta React butta via storia, selezione e nome del
 * precedente invece di riusarli per quello nuovo.
 *
 * Il tipo restituito è scritto apposta: senza, un caso dimenticato nello switch darebbe undefined, che
 * per React è una vista vuota e per TypeScript un risultato valido.
 */
export function Pagina({ motore, bozza }: Props): ReactElement {
  const percorso = usePercorso();
  const rotta = analizza(percorso);

  switch (rotta.nome) {
    case 'bozza':
      return <Editor key="bozza" motore={motore} leggiIniziale={bozza.leggi} ritmo={null} onCambia={bozza.salva} />;
    case 'ritmo':
      return <PaginaRitmo key={rotta.id} id={rotta.id} motore={motore} />;
    case 'assente':
      return <Avviso titolo="Pagina inesistente">L'indirizzo {percorso} non corrisponde a nulla.</Avviso>;
  }
}

function PaginaRitmo({ id, motore }: { id: string; motore: MotoreAudio }) {
  const { data, error, refetch } = useRitmo(id);
  const riprova = () => {
    segnaVistaNuova();
    void refetch();
  };
  // Prima i dati: se un aggiornamento in secondo piano fallisce, l'editor aperto non deve sparire.
  if (data) return <Editor motore={motore} leggiIniziale={() => data.brano} ritmo={data} />;
  if (error instanceof ErroreApi && error.stato === 404) {
    return <Avviso titolo="Ritmo inesistente">Può essere stato eliminato, o il collegamento è incompleto.</Avviso>;
  }
  if (error) {
    return (
      <Avviso titolo="Il ritmo non si è caricato">
        Il server non risponde. <button type="button" onClick={riprova}>Riprova</button>
      </Avviso>
    );
  }
  return <Avviso titolo="Caricamento del ritmo">Attendi un momento.</Avviso>;
}

function Avviso({ titolo, children }: { titolo: string; children: ReactNode }) {
  // La chiave rifà il solo titolo, che così riprende il focus di «Riprova»; il collegamento sotto tiene il suo.
  return (
    <main className="pagina">
      <header className="testata"><Titolo key={titolo}>{titolo}</Titolo></header>
      <p>{children}</p>
      <p><Collegamento verso="/">Torna alla bozza</Collegamento></p>
    </main>
  );
}
