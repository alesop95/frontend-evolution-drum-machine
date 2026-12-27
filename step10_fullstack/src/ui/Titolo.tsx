import { useEffect, useRef } from 'react';
import { haNavigato } from '../rotte/navigazione.tsx';

/*
 * Cambiando documento il browser azzera il focus e annuncia il titolo. Una navigazione nel client non
 * lo fa: il focus resterebbe su un elemento scomparso, cioè su body. Lo si porta sul titolo della
 * nuova vista, salvo al primo caricamento o se l'utente è già altrove.
 */
export function Titolo({ children }: { children: string }) {
  const titolo = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    document.title = `${children} - Drum machine`;
  }, [children]);

  useEffect(() => {
    if (haNavigato() && document.activeElement === document.body) titolo.current?.focus();
  }, []);

  return <h1 ref={titolo} tabIndex={-1}>{children}</h1>;
}
