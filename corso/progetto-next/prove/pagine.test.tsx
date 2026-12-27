import { renderToString } from 'react-dom/server';
import { expect, describe, it } from 'vitest';
import Pagina, { dynamicParams, generateMetadata, generateStaticParams } from '../app/[ritmo]/page.tsx';
import Indice from '../app/page.tsx';
import { RITMI } from '../app/ritmi.ts';
import { MODELLI } from '../src/dominio/brano.ts';
import { NOMI, NOMI_INTENSITA } from '../src/ui/nomi.ts';

/* Ambiente Node, senza window né localStorage: è quello in cui `next build` rende le pagine. */
const props = (ritmo: string) => ({ params: Promise.resolve({ ritmo }) });
const html = async (ritmo: string) => renderToString(await Pagina(props(ritmo)));

describe('pagine dei ritmi', () => {
  it('c\'è una pagina per ogni modello, con un indirizzo proprio, e nessun\'altra', () => {
    const indirizzi = generateStaticParams().map((p) => p.ritmo);
    expect(indirizzi).toEqual(['quattro-quarti', 'boom-bap', 'clave-3-2']);
    expect(indirizzi).toHaveLength(MODELLI.length);
    expect(dynamicParams).toBe(false);
  });

  it.each(RITMI)('$slug: titolo e sequenza sono già nell\'HTML', async ({ slug, nome, brano }) => {
    const pagina = await html(slug);
    expect((await generateMetadata(props(slug))).title).toContain(nome);
    expect(pagina).toContain('<h1>Drum machine</h1>');
    expect(pagina).toContain(`<span aria-current="page">${nome}</span>`);
    const attesi = brano.tracce.flatMap((t) =>
      t.passi.map((intensita, i) => `${NOMI[t.voce]}, passo ${i + 1}, ${NOMI_INTENSITA[intensita]}`));
    const resi = [...pagina.matchAll(/aria-label="([^"]*, passo [^"]*)"/g)].map((m) => m[1]);
    expect(resi).toEqual(attesi);
    // L'istantanea per il server: motore fermo e nessun passo in ascolto.
    expect(pagina).toMatch(/class="primario"[^>]*>Avvia</);
    expect(pagina).not.toContain('testina');
  });

  it('ogni pagina porta alle altre, e l\'indice a tutte', async () => {
    const mete = (testo: string) => [...testo.matchAll(/<a [^>]*href="\/([^"/]*)\/?"/g)].map((m) => m[1]);
    expect(mete(await html('boom-bap'))).toEqual(['quattro-quarti', 'clave-3-2']);
    expect(mete(renderToString(<Indice />))).toEqual(RITMI.map((r) => r.slug));
  });
});
