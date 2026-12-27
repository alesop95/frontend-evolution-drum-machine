import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Macchina } from '../../src/ui/Macchina.tsx';
import { Collegamenti } from '../Collegamenti.tsx';
import { RITMI } from '../ritmi.ts';

interface Props {
  params: Promise<{ ritmo: string }>;
}

/* Le pagine sono queste e nessun'altra: un indirizzo fuori elenco è un 404, non una pagina da generare. */
export const dynamicParams = false;
export const generateStaticParams = () => RITMI.map(({ slug }) => ({ ritmo: slug }));

async function trova({ params }: Props) {
  const { ritmo } = await params;
  return RITMI.find(({ slug }) => slug === ritmo) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { nome, brano } = await trova(props);
  return { title: `${nome} - Drum machine`, description: `${nome}, ${brano.bpm} bpm: la sequenza a sedici passi, da ascoltare e modificare.` };
}

export default async function Pagina(props: Props) {
  const { slug, brano } = await trova(props);
  return (
    <main className="pagina">
      <header className="testata">
        <h1>Drum machine</h1>
        <p>Tappa 9: React, TypeScript e un motore audio che non dipende da React.</p>
      </header>
      <Macchina ritmo={slug} brano={brano} />
      <Collegamenti aperto={slug} />
    </main>
  );
}
