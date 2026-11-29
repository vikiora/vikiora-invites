import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultSampleFor, getTemplate, getTemplates } from '@/lib/templates';
import TemplateRenderer from '@/components/TemplateRenderer';

export function generateStaticParams() {
  return getTemplates().map((t) => ({ template: t.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ template: string }> }): Promise<Metadata> {
  const t = getTemplate((await params).template);
  return t ? { title: `${t.name} demo`, description: t.description } : {};
}

/** A live demo with sample details. It shows every feature (Family plan) and saves nothing. */
export default async function Demo({ params, searchParams }: { params: Promise<{ template: string }>; searchParams: Promise<{ lang?: string }> }) {
  const { template } = await params;
  const { lang } = await searchParams;
  const t = getTemplate(template);
  if (!t) notFound();
  const isHi = lang === 'hi';
  const cfg = defaultSampleFor(t, isHi ? 'hi' : 'en');
  const guest = isHi
    ? { name: 'रमेश मामा', relationship: 'मामाजी', code: 'demo' }
    : { name: 'Ramesh Mama', relationship: 'Uncle', code: 'demo' };
  return (
    <>
      <TemplateRenderer rawHtml={t.html} config={cfg} plan="platinum" slug={`demo-${t.id}`} guest={guest} mode="demo" />
      <div className="demo-bar">
        <span>Demo ({isHi ? 'हिन्दी' : 'English'})</span>
        <Link className="btn small" href={isHi ? `/demo/${t.id}` : `/demo/${t.id}?lang=hi`}>{isHi ? 'English' : 'हिन्दी'}</Link>
        <Link className="btn small" href={`/create?template=${t.id}`}>Use this template</Link>
        <Link href="/templates">All templates</Link>
      </div>
    </>
  );
}
