import { codifica, decodifica, type Lettura } from './codifica.ts';
import type { Brano } from './tipi.ts';

const CHIAVE = '#ritmo=';

/* Il frammento, dopo `#`, resta nel browser: il server non lo riceve e non lo registra. */
const frammentoDi = (brano: Brano): string => CHIAVE + codifica(brano);

export const indirizzoDi = (brano: Brano): string => location.href.split('#')[0] + frammentoDi(brano);

/* null se l'indirizzo non parla di ritmi: un frammento qualunque non è un errore. */
export const leggiIndirizzo = (): Lettura | null =>
  location.hash.startsWith(CHIAVE) ? decodifica(location.hash.slice(CHIAVE.length)) : null;

export const indirizzoMostra = (brano: Brano): boolean => location.hash === frammentoDi(brano);

export const scriviIndirizzo = (brano: Brano): void =>
  history.replaceState(history.state, '', indirizzoDi(brano));

export function togliRitmoDaIndirizzo(): void {
  if (!location.hash.startsWith(CHIAVE)) return;
  history.replaceState(history.state, '', location.pathname + location.search);
}
