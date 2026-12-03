import { getInvitationByKey } from '@/lib/db';
import { isInvitationExpired } from '@/lib/expiry';
import { effectivePlanId } from '@/lib/plans';
import { compileTemplate } from '@/lib/template-compiler';
import { getAllTemplateRecords, getTemplate } from '@/lib/templates';
import { err } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 1-Click Permanent Offline Keepsake Download.
 * Generates a self-contained HTML invitation file that the customer can save
 * permanently to their own device before the 15-day post-wedding R2 auto-cleanup.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const inv = await getInvitationByKey(key);
  if (!inv) return err('Invitation not found.', 404);
  if (isInvitationExpired(inv)) return err('This invitation has concluded and is no longer available.', 410);

  const tpl = getTemplate(inv.config.template) ?? getAllTemplateRecords()[0];
  if (!tpl) return err('Template not found.', 404);

  const plan = effectivePlanId(inv.plan);
  const compiled = compileTemplate(tpl.html, {
    config: inv.config,
    plan,
    guest: null,
    preview: false,
    skipGate: false,
  });

  const keepsakeNotice = `<!-- Vikiora Invites — Permanent Personal Keepsake (saved ${new Date().toISOString().slice(0, 10)}) -->\n`;
  const html = keepsakeNotice + compiled;
  const safeSlug = (inv.slug || 'invitation').replace(/[^a-z0-9_-]/gi, '-').toLowerCase();

  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'content-disposition': `attachment; filename="${safeSlug}-vikiora-keepsake.html"`,
      'cache-control': 'no-store',
    },
  });
}
