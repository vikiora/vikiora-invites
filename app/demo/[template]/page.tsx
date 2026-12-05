import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { defaultSampleFor, getTemplate, getTemplates } from '@/lib/templates';
import DemoViewer from '@/components/DemoViewer';

export function generateStaticParams() {
  return getTemplates().map((t) => ({ template: t.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ template: string }> }): Promise<Metadata> {
  const t = getTemplate((await params).template);
  return t ? { title: `${t.name} demo`, description: t.description } : {};
}

/** A live interactive demo where visitors can try their own names immediately before creating an invite. */
export default async function Demo({
  params,
  searchParams,
}: {
  params: Promise<{ template: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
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
    <DemoViewer
      templateId={t.id}
      templateName={t.name}
      templatePriceInr={t.priceInr}
      rawHtml={t.html}
      initialConfig={cfg}
      initialGuest={guest}
    />
  );
}
