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
  return json({ slug: row.slug, plan: effectivePlanId(row.plan), config: row.config, ownerName: row.owner_name, ownerPhone: row.owner_phone });
}

export async function PUT(req: Request, { params }: Ctx) {
  const { key } = await params;
  const row = await getInvitationByKey(key);
  if (!row) return err('Not found', 404);
  const body = await req.json().catch(() => null);
  const { config, error } = sanitizeConfig(body?.config);
  if (!config) return err(error || 'Invalid details.');
  const ownerName = typeof body?.ownerName === 'string' ? body.ownerName.trim().slice(0, 80) || null : null;
  await updateInvitation(row, config, ownerName, normalizePhone(body?.ownerPhone));
  return json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { key } = await params;
  const row = await getInvitationByKey(key);
  if (!row) return err('Not found', 404);
  await deleteInvitation(row);
  return json({ ok: true });
}
