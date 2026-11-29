import { q, one, getInvitationBySlug } from './db';
import type { InvitationRow, InviteConfig, PlanId } from './types';
import { PLANS } from './plans';
import { id, secretKey, slugify } from './util';
import { deleteImageByUrl } from './storage';

export async function uniqueSlug(names: string[]): Promise<string> {
  const base = slugify(names.join('-'));
  let slug = base;
  for (let i = 0; i < 6; i++) {
    if (!(await getInvitationBySlug(slug))) return slug;
    slug = `${base}-${id(4).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
  }
  return `${base}-${id(8).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
}

export async function createInvitation(config: InviteConfig, ownerName: string | null, ownerPhone: string | null) {
  const inv = {
    id: id(14),
    slug: await uniqueSlug(config.names),
    manageKey: secretKey(),
  };
  await q(
    `INSERT INTO invitations (id, slug, manage_key, template, occasion, config, plan, owner_name, owner_phone, event_at)
     VALUES ($1,$2,$3,$4,$5,$6,'free',$7,$8,$9)`,
    [inv.id, inv.slug, inv.manageKey, config.template, config.occasion, JSON.stringify(config), ownerName, ownerPhone, new Date(config.dateTime)],
  );
  return inv;
}

export async function updateInvitation(row: InvitationRow, config: InviteConfig, ownerName: string | null, ownerPhone: string | null) {
  await q(
    `UPDATE invitations SET template=$2, occasion=$3, config=$4, owner_name=$5, owner_phone=$6, event_at=$7, updated_at=now() WHERE id=$1`,
    [row.id, config.template, config.occasion, JSON.stringify(config), ownerName, ownerPhone, new Date(config.dateTime)],
  );
  // Remove photos that the host took out of the invitation.
  const kept = new Set([...config.photos, config.video ?? '']);
  for (const u of [...row.config.photos, row.config.video ?? '']) if (u && !kept.has(u)) await deleteImageByUrl(u).catch(() => {});
}

export async function deleteInvitation(row: InvitationRow) {
  for (const u of [...row.config.photos, row.config.video ?? '']) if (u) await deleteImageByUrl(u).catch(() => {});
  await q('DELETE FROM invitations WHERE id=$1', [row.id]);
}

/** Unlocks a plan. Only call this after the payment is verified on the server. */
export async function applyPlan(invitationId: string, plan: PlanId) {
  if (!(plan in PLANS)) return;
  await q(`UPDATE invitations SET plan=$2, paid_at=now() WHERE id=$1`, [invitationId, plan]);
}

export async function stats(invitationId: string) {
  const guests = await q<{ n: string }>('SELECT count(*) AS n FROM guests WHERE invitation_id=$1', [invitationId]);
  const opened = await q<{ n: string }>(
    `SELECT count(DISTINCT guest_id) AS n FROM events WHERE invitation_id=$1 AND type='opened' AND guest_id IS NOT NULL`,
    [invitationId],
  );
  const views = await q<{ n: string }>(`SELECT count(*) AS n FROM events WHERE invitation_id=$1 AND type='opened'`, [invitationId]);
  const rs = await q<{ reply: string; n: string; p: string }>(
    `SELECT reply, count(*) AS n, COALESCE(sum(people),0) AS p FROM rsvps WHERE invitation_id=$1 GROUP BY reply`,
    [invitationId],
  );
  const get = (r: string) => rs.find((x) => x.reply === r);
  return {
    guests: Number(guests[0]?.n ?? 0),
    openedGuests: Number(opened[0]?.n ?? 0),
    views: Number(views[0]?.n ?? 0),
    yes: Number(get('yes')?.n ?? 0),
    yesPeople: Number(get('yes')?.p ?? 0),
    no: Number(get('no')?.n ?? 0),
    maybe: Number(get('maybe')?.n ?? 0),
  };
}

export async function ownerOf(key: string) {
  return one<InvitationRow>('SELECT * FROM invitations WHERE manage_key=$1', [key]);
}
