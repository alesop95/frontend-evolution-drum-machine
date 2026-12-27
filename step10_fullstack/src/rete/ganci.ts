import { QueryClient, useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NuovoRitmo, Ritmo, VoceElenco } from '../../condiviso/schema.ts';
import { aggiornaRitmo, creaRitmo, elencaRitmi, eliminaRitmo, ErroreApi, leggiRitmo } from './api.ts';

const chiavi = {
  elenco: ['ritmi', 'elenco'] as const,
  ritmo: (id: string) => ['ritmi', 'singolo', id] as const,
  eliminazione: ['ritmi', 'eliminazione'] as const,
};

export const creaClienteQuery = (): QueryClient => new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Riprovare ha senso se la rete o il server hanno avuto un guasto, non se hanno detto di no.
      retry: (tentativi, errore) =>
        tentativi < 2 && !(errore instanceof ErroreApi && errore.stato < 500),
    },
    // Senza rete una modifica resterebbe in attesa, in silenzio: meglio che fallisca e lo dica.
    mutations: { networkMode: 'always' },
  },
});

/* Il segnale annulla la richiesta quando nessun componente ne aspetta più la risposta. */
export const useRitmi = () =>
  useQuery({ queryKey: chiavi.elenco, queryFn: ({ signal }) => elencaRitmi(signal) });

export const useRitmo = (id: string) =>
  useQuery({ queryKey: chiavi.ritmo(id), queryFn: ({ signal }) => leggiRitmo(id, signal) });

/*
 * Creare e aggiornare restituiscono il ritmo salvato: entra in cache senza una seconda richiesta. Prima
 * si ferma una rilettura già in volo, che arrivando dopo rimetterebbe in cache la versione vecchia.
 */
export function useSalvaRitmo() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({ base, dati }: { base: { id: string; versione: number } | null; dati: NuovoRitmo }): Promise<Ritmo> =>
      base ? aggiornaRitmo(base.id, base.versione, dati) : creaRitmo(dati),
    onSuccess: async (ritmo) => {
      await cache.cancelQueries({ queryKey: chiavi.ritmo(ritmo.id) });
      cache.setQueryData(chiavi.ritmo(ritmo.id), ritmo);
      // Senza attendere: chi salva aspetterebbe anche la rilettura dell'elenco, con i suoi tentativi.
      void cache.invalidateQueries({ queryKey: chiavi.elenco });
    },
  });
}

/*
 * Aggiornamento ottimistico: la voce sparisce subito e torna se il server rifiuta. Prima si ferma
 * una lettura già in volo, che arrivando dopo rimetterebbe in elenco la voce appena tolta.
 */
export function useEliminaRitmo() {
  const cache = useQueryClient();
  return useMutation({
    mutationKey: chiavi.eliminazione,
    mutationFn: eliminaRitmo,
    onMutate: async (id) => {
      dimenticaRifiutate(cache, id);
      await cache.cancelQueries({ queryKey: chiavi.elenco });
      const prima = cache.getQueryData<VoceElenco[]>(chiavi.elenco);
      cache.setQueryData<VoceElenco[]>(chiavi.elenco, (voci) => voci?.filter((v) => v.id !== id));
      return { tolta: prima?.find((v) => v.id === id) };
    },
    // Si rimette solo questa voce: ripristinare tutto l'elenco annullerebbe le altre eliminazioni in corso.
    onError: (_errore, _id, contesto) => {
      const tolta = contesto?.tolta;
      if (!tolta) return;
      cache.setQueryData<VoceElenco[]>(chiavi.elenco, (voci = []) =>
        [...voci.filter((v) => v.id !== tolta.id), tolta].sort((a, b) => b.aggiornato.localeCompare(a.aggiornato)));
    },
    onSuccess: (_esito, id) => cache.removeQueries({ queryKey: chiavi.ritmo(id) }),
    // Senza attendere: restituire la promessa terrebbe nascosto l'errore fino alla fine della rilettura.
    onSettled: () => { void cache.invalidateQueries({ queryKey: chiavi.elenco }); },
  });
}

/*
 * Gli id che il server non ha voluto eliminare. Si leggono dal registro delle mutazioni perché il
 * rifiuto può arrivare quando chi ha premuto Elimina è già su un'altra vista, con un altro componente.
 */
export const useEliminazioniRifiutate = (): string[] =>
  useMutationState({
    filters: { mutationKey: chiavi.eliminazione, status: 'error' },
    select: (mutazione) => mutazione.state.variables as string,
  });

/* Un'eliminazione nuova chiude gli avvisi vecchi, non quelli delle altre ancora in corso con lei. */
function dimenticaRifiutate(cache: QueryClient, id: string) {
  const registro = cache.getMutationCache();
  const sola = cache.isMutating({ mutationKey: chiavi.eliminazione }) === 1;
  for (const m of registro.findAll({ mutationKey: chiavi.eliminazione, status: 'error' })) {
    if (sola || m.state.variables === id) registro.remove(m);
  }
}

export function useRicaricaRitmo() {
  const cache = useQueryClient();
  return (id: string): Promise<Ritmo> =>
    cache.fetchQuery({ queryKey: chiavi.ritmo(id), queryFn: ({ signal }) => leggiRitmo(id, signal), staleTime: 0 });
}
