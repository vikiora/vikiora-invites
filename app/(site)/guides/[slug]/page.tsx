import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { GUIDES, getGuide } from '@/lib/guides';
import AdSlot from '@/components/AdSlot';

export function generateStaticParams() { return GUIDES.map((g) => ({ slug: g.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = getGuide((await params).slug);
  return g ? { title: g.title, description: g.summary } : {};
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = getGuide((await params).slug);
  if (!g) notFound();
  return (
    <article className="prose">
      <h1>{g.title}</h1>
      {g.body.map((b, i) => (<div key={i}>{b.h && <h2>{b.h}</h2>}<p>{b.p}</p></div>))}
      <AdSlot placement="guides" />
      <p><Link className="btn primary" href="/templates">Create your invitation</Link></p>
    </article>
  );
}
