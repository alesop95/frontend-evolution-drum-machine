import { useEffect, useEffectEvent, useState } from 'react';
import { leggiNota } from '../dominio/ingressi.ts';
import type { Accento, Voce } from '../dominio/tipi.ts';

export type StatoMidi =
  | { readonly tipo: 'assente' | 'spento' | 'in attesa' | 'negato' | 'guasto' }
  | { readonly tipo: 'collegato'; readonly dispositivi: readonly string[] };

export function useMidi(suNota: (voce: Voce, intensita: Accento, istante: number) => void) {
  const suona = useEffectEvent(suNota);
  const [accesso, setAccesso] = useState<MIDIAccess | null>(null);
  // Per i tipi del DOM il metodo esiste sempre; manca in alcuni browser e nelle pagine senza HTTPS.
  const [stato, setStato] = useState<StatoMidi>(() => ({ tipo: 'requestMIDIAccess' in navigator ? 'spento' : 'assente' }));

  /*
   * L'accesso sta nello stato e l'effetto ne segue la vita: un permesso concesso quando il componente non
   * c'è più non trova nessuno che apra le porte.
   */
  useEffect(() => {
    if (!accesso) return;
    // Una porta staccata può uscire da accesso.inputs conservando il gestore, e riaprirsi da sola quando torna.
    const aperte = new Set<MIDIInput>();
    const ricevi = (e: MIDIMessageEvent) => {
      const nota = leggiNota(e.data);
      if (nota) suona(nota.voce, nota.intensita, e.timeStamp);
    };
    const aggiorna = () => {
      const presenti: MIDIInput[] = [];
      accesso.inputs.forEach((porta) => { if (porta.state === 'connected') presenti.push(porta); });
      for (const porta of presenti) {
        // Assegnare il gestore apre la porta, e l'apertura richiama questa funzione: si fa una volta sola.
        if (aperte.has(porta)) continue;
        aperte.add(porta);
        porta.onmidimessage = ricevi;
      }
      setStato({ tipo: 'collegato', dispositivi: presenti.map((porta) => porta.name ?? 'senza nome') });
    };
    accesso.onstatechange = aggiorna;
    aggiorna();
    return () => {
      accesso.onstatechange = null;
      // Chiudere, oltre che smettere di ascoltare: solo una porta chiusa non si riapre al ritorno del dispositivo.
      aperte.forEach((porta) => { porta.onmidimessage = null; void porta.close(); });
    };
  }, [accesso]);

  /* Da chiamare da un gesto: qui il browser mostra la richiesta di permesso. */
  const collega = async () => {
    setStato({ tipo: 'in attesa' });
    try {
      setAccesso(await navigator.requestMIDIAccess());
    } catch (errore) {
      const negato = errore instanceof DOMException && ['NotAllowedError', 'SecurityError'].includes(errore.name);
      setStato({ tipo: negato ? 'negato' : 'guasto' });
    }
  };
  const scollega = () => {
    setAccesso(null);
    setStato({ tipo: 'spento' });
  };
  return { stato, collega, scollega };
}
