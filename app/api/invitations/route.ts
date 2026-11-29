import { sanitizeConfig } from '@/lib/validate';
import { createInvitation } from '@/lib/service';
import { clientIp, err, json, normalizePhone, rateLimit, siteUrl } from '@/lib/util';

export async function POST(req: Request) {
  if (!rateLimit(`create:${clientIp(req)}`, 20, 3_600_000)) return err('Too many invitations. Please try later.', 429);
  const body = await req.json().catch(() => null);
  const { config, error } = sanitizeConfig(body?.config);
  if (!config) return err(error || 'Invalid details.');
  const ownerName = typeof body?.ownerName === 'string' ? body.ownerName.trim().slice(0, 80) || null : null;
  const ownerPhone = normalizePhone(body?.ownerPhone);
  const inv = await createInvitation(config, ownerName, ownerPhone);
  return json({
    slug: inv.slug,
    manageKey: inv.manageKey,
    manageUrl: `${siteUrl()}/manage/${inv.manageKey}`,
    inviteUrl: `${siteUrl()}/i/${inv.slug}`,
  });
}
