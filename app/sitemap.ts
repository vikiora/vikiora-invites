import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/util';
import { GUIDES } from '@/lib/guides';
import { getTemplates } from '@/lib/templates';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const pages = ['', '/templates', '/pricing', '/guides', '/privacy', '/terms'].map((p) => ({ url: `${base}${p}` }));
  return [
    ...pages,
    ...GUIDES.map((g) => ({ url: `${base}/guides/${g.slug}` })),
    ...getTemplates().map((t) => ({ url: `${base}/demo/${t.id}` })),
  ];
}
