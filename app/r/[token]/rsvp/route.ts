import { getGuestByToken, getInvitationById, q } from '@/lib/db';
import { isInvitationExpired, resolveLastEventDate } from '@/lib/expiry';
import { clampHeadcount, normalizeWhatsAppNumber } from '@/lib/guest-utils';
import { clientIp, err, guestCode, json, rateLimit } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function mapStatusToDb(raw: unknown): 'yes' | 'no' | 'maybe' | null {
  if (raw === 'attending' || raw === 'yes') return 'yes';
  if (raw === 'not_attending' || raw === 'no') return 'no';
  if (raw === 'maybe') return 'maybe';
  return null;
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

/**
 * POST /r/:token/rsvp
 * Saves the guest's RSVP (rsvp_source='web') OR records a forwarded recipient as a brand new
 * guest row (source='self_added') without ever overwriting the original guest's RSVP.
 */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ip = clientIp(req);
  if (!rateLimit(`rsvp-token:${token}`, 12, 600_000) || !rateLimit(`rsvp-ip:${ip}`, 30, 600_000)) {
    return err('Too many RSVP attempts. Please wait a few minutes and try again.', 429);
  }

  const guest = await getGuestByToken(token);
  if (!guest) return err('Invalid invitation token.', 404);

  const inv = await getInvitationById(guest.invitation_id);
  if (!inv || isInvitationExpired(inv)) return err('This invitation is no longer active.', 410);

  const lastEventDate = resolveLastEventDate(inv.config);
  if (lastEventDate.getTime() + 86_400_000 < Date.now()) {
    return err('The RSVP deadline for this event has passed.', 400);
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return err('Invalid JSON body.', 400);

  const dbStatus = mapStatusToDb(body.status ?? body.reply);
  if (!dbStatus) return err('Choose Attending, Maybe, or Not attending.', 400);

  const allowedEventNames = new Set((inv.config.events || []).map((e) => e.name));
  const rawEvents: string[] = Array.isArray(body.events)
    ? body.events
        .map((x: unknown) => sanitizeText(x, 80))
        .filter((x: string) => x && (allowedEventNames.size === 0 || allowedEventNames.has(x)))
        .slice(0, 10)
    : [];
  const note = sanitizeText(body.note, 450) || null;

  // Forwarded recipient flow ("Not {guest_name}? Tap here")
  if (body.selfAdded === true) {
    const newName = sanitizeText(body.name, 100);
    if (!newName) return err('Please enter your full name.', 400);
    const { normalized, valid } = normalizeWhatsAppNumber(typeof body.phone === 'string' ? body.phone : '');
    if (!valid) return err('Please enter a valid mobile/WhatsApp number.', 400);
    const hc = dbStatus === 'no' ? 0 : clampHeadcount(body.headcount, 1);

    const newToken = guestCode();
    await q(
      `INSERT INTO r_invitation_guest (
         invitation_id, guest_name, whatsapp_number, invite_code,
         max_headcount, source, is_unlisted,
         reply_status, headcount, rsvp_events, rsvp_note, rsvp_source, rsvp_on
       ) VALUES ($1,$2,$3,$4,$5,'self_added',1,$6,$7,$8::jsonb,$9,'web',CURRENT_TIMESTAMP)`,
      [inv.id, newName, normalized, newToken, Math.max(1, hc), dbStatus, hc, JSON.stringify(rawEvents), note],
    );
    return json({ ok: true, selfAdded: true, token: newToken });
  }

  // Original guest RSVP update
  const maxAllowed = Math.max(1, Number(guest.max_headcount || 1));
  const requestedHc = Number(body.headcount ?? 1);
  if (dbStatus !== 'no' && (!Number.isFinite(requestedHc) || requestedHc < 1 || requestedHc > maxAllowed)) {
    return err(`Headcount must be between 1 and ${maxAllowed}.`, 400);
  }
  const finalHc = dbStatus === 'no' ? 0 : Math.round(requestedHc);

  await q(
    `UPDATE r_invitation_guest
        SET reply_status = $2,
            headcount = $3,
            rsvp_events = $4::jsonb,
            rsvp_note = $5,
            rsvp_source = 'web',
            rsvp_on = CURRENT_TIMESTAMP,
            updated_on = CURRENT_TIMESTAMP
      WHERE id = $1`,
    [guest.id, dbStatus, finalHc, JSON.stringify(rawEvents), note],
  );

  return json({
    ok: true,
    status: dbStatus === 'yes' ? 'attending' : dbStatus === 'no' ? 'not_attending' : 'maybe',
    headcount: finalHc,
    events: rawEvents,
  });
}
