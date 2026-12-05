import { getInvitationByKey } from '@/lib/db';
import { effectivePlanId } from '@/lib/plans';
import { sanitizeConfig } from '@/lib/validate';
import { deleteInvitation, updateInvitation } from '@/lib/service';
import { err, json, normalizePhone } from '@/lib/util';

type Ctx = { params: Promise<{ key: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { key } = await params;
  const row = await getInvitationByKey(key);
  if (!row) return err('Not found', 404);
  return json({
    slug: row.slug,
    plan: effectivePlanId(row.plan),
    status: row.status ?? 'ACTIVE',
    eventTitle: row.event_title,
    expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
    originalPublishedEventDate: row.original_published_event_at
      ? new Date(row.original_published_event_at).toISOString()
      : null,
    config: row.config,
    ownerName: row.owner_name,
    ownerPhone: row.owner_phone,
  });
}

export async function PUT(req: Request, { params }: Ctx) {
  const { key } = await params;
  const row = await getInvitationByKey(key);
  if (!row) return err('Not found', 404);
  const body = await req.json().catch(() => null);
  const { config, error } = sanitizeConfig(body?.config);
  if (!config) return err(error || 'Invalid details.');
  // Never allow client PUT to self-grant paid add-ons on a paid invitation; preserve server-granted add-ons
  const safeConfig = row.plan !== 'free'
    ? { ...config, addons: row.config.addons }
    : config;
  const ownerName = typeof body?.ownerName === 'string' ? body.ownerName.trim().slice(0, 80) || null : null;
  const result = await updateInvitation(row, safeConfig, ownerName, normalizePhone(body?.ownerPhone));
  if (!result.ok) return err(result.error, 400);
  return json({ ok: true, expiresAt: result.expiresAt });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { key } = await params;
  const row = await getInvitationByKey(key);
  if (!row) return err('Not found', 404);
  await deleteInvitation(row);
  return json({ ok: true });
}
