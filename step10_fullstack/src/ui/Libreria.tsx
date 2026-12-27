import { useRef } from 'react';
import { ELENCO_MASSIMO } from '../../condiviso/schema.ts';
import { useEliminaRitmo, useEliminazioniRifiutate, useRitmi } from '../rete/ganci.ts';
import { Collegamento } from '../rotte/navigazione.tsx';
import { versoRitmo } from '../rotte/rotte.ts';

export function Libreria({ idCorrente }: { idCorrente: string | null }) {
  const { data: ritmi, isError, refetch } = useRitmi();
  const elimina = useEliminaRitmo();
  const titolo = useRef<HTMLHeadingElement>(null);
  const rifiutate = useEliminazioniRifiutate();
  const tornate = ritmi?.filter((r) => rifiutate.includes(r.id)) ?? [];

  const togli = (id: string) => {
    elimina.mutate(id);
    // La voce sparisce con il pulsante che ha il focus: lo si porta sul titolo dell'elenco, non su body.
    titolo.current?.focus();
  };

  const riprova = () => {
    void refetch();
    titolo.current?.focus();
  };

  return (
    <nav aria-labelledby="titolo-libreria">
      <h2 id="titolo-libreria" ref={titolo} tabIndex={-1}>Libreria</h2>
      {idCorrente && <p><Collegamento verso="/">Torna alla bozza</Collegamento></p>}
      {ritmi?.length === 0 && <p className="nota">Ancora nessun ritmo. Dai un nome alla bozza e salvala.</p>}
      {ritmi && ritmi.length > 0 && (
        <ul className="modelli">
          {ritmi.map(({ id, nome }) => (
            <li key={id}>
              <Collegamento verso={versoRitmo(id)} corrente={id === idCorrente}>{nome}</Collegamento>
              {id !== idCorrente && (
                <button type="button" aria-label={`Elimina ${nome}`} onClick={() => togli(id)}>Elimina</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {ritmi && ritmi.length >= ELENCO_MASSIMO && <p className="nota">Qui ci sono i {ELENCO_MASSIMO} ritmi più recenti. Se ce ne sono altri, si aprono dal loro indirizzo.</p>}
      {!ritmi && !isError && <p className="nota">Caricamento della libreria</p>}
      {isError && (
        <p className="errore" role="alert">
          La libreria non è raggiungibile. <button type="button" onClick={riprova}>Riprova</button>
        </p>
      )}
      {tornate.length > 0 && (
        <p className="errore" role="alert">
          {tornate.map((r) => `«${r.nome}» non è stato eliminato: è tornato nell'elenco.`).join(' ')}
        </p>
      )}
    </nav>
  );
}
