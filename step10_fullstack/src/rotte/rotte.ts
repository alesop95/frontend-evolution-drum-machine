/* Le rotte come dati: una funzione pura da percorso a unione discriminata, e la sua inversa. */
export type Rotta =
  | { readonly nome: 'bozza' }
  | { readonly nome: 'ritmo'; readonly id: string }
  | { readonly nome: 'assente' };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export function analizza(percorso: string): Rotta {
  const parti = percorso.split('/').filter(Boolean);
  if (parti.length === 0) return { nome: 'bozza' };
  const [prima, id] = parti;
  if (prima === 'ritmi' && parti.length === 2 && id && UUID.test(id)) return { nome: 'ritmo', id };
  return { nome: 'assente' };
}

export const versoRitmo = (id: string): string => `/ritmi/${id}`;
