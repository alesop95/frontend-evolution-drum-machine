import { useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';

/*
 * L'indirizzo è uno stato esterno a React, come il motore audio: si legge con lo stesso gancio.
 * popstate avvisa solo per Indietro e Avanti; pushState non emette nulla, quindi si avvisa a mano.
 */
const ascoltatori = new Set<() => void>();
let navigato = false;

/* Vero dopo il primo cambio di rotta: distingue una vista nuova dal caricamento della pagina. */
export const haNavigato = (): boolean => navigato;

/* Riprova sostituisce la vista senza cambiare indirizzo: anche lì il titolo deve prendere il focus. */
export const segnaVistaNuova = (): void => { navigato = true; };

function iscrivi(ascoltatore: () => void): () => void {
  ascoltatori.add(ascoltatore);
  const suPopstate = () => {
    navigato = true;
    ascoltatore();
  };
  window.addEventListener('popstate', suPopstate);
  return () => {
    ascoltatori.delete(ascoltatore);
    window.removeEventListener('popstate', suPopstate);
  };
}

export const usePercorso = (): string =>
  useSyncExternalStore(iscrivi, () => window.location.pathname);

export function naviga(percorso: string): void {
  if (percorso === window.location.pathname) return;
  navigato = true;
  window.history.pushState(null, '', percorso);
  for (const ascoltatore of ascoltatori) ascoltatore();
}

/*
 * Resta un vero collegamento: si apre in un'altra scheda, si copia, funziona con il tasto centrale.
 * Si intercetta soltanto il clic semplice, l'unico che vogliamo gestire senza ricaricare la pagina.
 */
export function Collegamento({ verso, corrente, children }: { verso: string; corrente?: boolean; children: ReactNode }) {
  const suClic = (e: MouseEvent) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    naviga(verso);
  };
  return <a href={verso} onClick={suClic} aria-current={corrente ? 'page' : undefined}>{children}</a>;
}
