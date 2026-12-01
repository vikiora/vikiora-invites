import { getInvitationByKey, q } from '@/lib/db';
import { effectivePlan } from '@/lib/plans';
import {
  DEFAULT_WHATSAPP_TEMPLATE,
  buildPersonalizedInviteUrl,
  normalizeWhatsAppNumber,
  renderWhatsAppMessage,
} from '@/lib/guest-utils';
import { buildEventTitle } from '@/lib/expiry';
import { err, json, siteUrl } from '@/lib/util';

type GuestDbRow = {
  id: string;
  name: string;
  phone: string | null;
  custom_note: string | null;
  sent_at: string | null;
};

async function dispatchWhatsAppBusinessApi(
  toE164: string,
  bodyText: string,
): Promise<{ ok: boolean; mode: 'live' | 'simulated'; messageId?: string; error?: string }> {
  const token = process.env.WHATSAPP_API_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const digits = toE164.replace(/\D+/g, '');

  if (!token || !phoneNumberId) {
    return {
      ok: true,
      mode: 'simulated',
      messageId: `sim_${Date.now()}_${digits.slice(-4)}`,
    };
  }

  try {
    const res = await fetch(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: digits,
        type: 'text',
        text: { preview_url: true, body: bodyText },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, mode: 'live', error: data?.error?.message || `HTTP ${res.status}` };
    }
    return { ok: true, mode: 'live', messageId: data?.messages?.[0]?.id };
  } catch (e) {
    return { ok: false, mode: 'live', error: e instanceof Error ? e.message : 'Network error' };
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const inv = body?.key ? await getInvitationByKey(String(body.key)) : null;
  if (!inv) return err('Not found', 404);

  const mode = body?.mode === 'vikiora_api' ? 'vikiora_api' : 'wa_me';
  const requestedIds: string[] = Array.isArray(body?.guestIds)
    ? body.guestIds.map(String).filter((x: string) => x.length > 0)
    : [];

  if (mode === 'wa_me') {
    if (!requestedIds.length) return err('Select at least one guest to mark as sent.');
    for (const gid of requestedIds) {
      await q(
        `UPDATE r_invitation_guest
            SET sent_on = COALESCE(sent_on, CURRENT_TIMESTAMP), sent_via = 'wa_me', updated_on = CURRENT_TIMESTAMP
          WHERE id = $1 AND invitation_id = $2`,
        [gid, inv.id],
      );
    }
    return json({ ok: true, mode: 'wa_me', sent: requestedIds.length });
  }

  const plan = effectivePlan(inv.plan);
  if (plan.autoApiQuota <= 0) {
    return err(
      `Automated Vikiora WhatsApp API blasts require Gold Pass (100 blasts) or Platinum Pass (500 blasts). Your ${plan.name} supports unlimited 1-click personal wa.me sending.`,
      402,
    );
  }

  const used = Number(inv.api_blasts_used ?? 0);
  const remainingQuota = Math.max(0, plan.autoApiQuota - used);

  const allGuests = await q<GuestDbRow>(
    `SELECT id, guest_name AS name, whatsapp_number AS phone, custom_note, sent_on AS sent_at
       FROM r_invitation_guest
      WHERE invitation_id = $1 AND is_unlisted = 0
      ORDER BY created_on, guest_name`,
    [inv.id],
  );

  const targets = requestedIds.length
    ? allGuests.filter((g) => requestedIds.includes(String(g.id)))
    : allGuests.filter((g) => !g.sent_at);

  const validTargets: (GuestDbRow & { normalizedPhone: string })[] = [];
  let skippedInvalid = 0;

  for (const g of targets) {
    const check = normalizeWhatsAppNumber(g.phone);
    if (check.valid && check.normalized) {
      validTargets.push({ ...g, normalizedPhone: check.normalized });
    } else {
      skippedInvalid++;
    }
  }

  if (!validTargets.length) {
    return err(
      skippedInvalid > 0
        ? `No valid WhatsApp numbers found (${skippedInvalid} skipped with invalid numbers).`
        : 'All eligible guests have already been sent invitations.',
      400,
    );
  }

  if (validTargets.length > remainingQuota) {
    return err(
      `You have ${remainingQuota} Vikiora WhatsApp API blasts remaining on ${plan.name}, but ${validTargets.length} guests are queued. Upgrade to Platinum Pass (500 blasts) or add the ₹249 Extra WhatsApp API Pack (+250 blasts).`,
      402,
    );
  }

  const template =
    typeof body?.messageTemplate === 'string' && body.messageTemplate.trim()
      ? body.messageTemplate.slice(0, 1500)
      : DEFAULT_WHATSAPP_TEMPLATE;
  const origin =
    typeof body?.origin === 'string' && /^https?:\/\//i.test(body.origin)
      ? body.origin
      : siteUrl();
  const eventTitle = inv.event_title || buildEventTitle(inv.config);

  let sentCount = 0;
  let failedCount = 0;
  let dispatchMode: 'live' | 'simulated' = 'simulated';

  for (const g of validTargets) {
    const inviteLink = buildPersonalizedInviteUrl(origin, inv.slug, g.name, String(g.id));
    const message = renderWhatsAppMessage(template, {
      guestName: g.name,
      eventTitle,
      customNote: g.custom_note,
      inviteLink,
    });
    const res = await dispatchWhatsAppBusinessApi(g.normalizedPhone, message);
    dispatchMode = res.mode;
    if (res.ok) {
      sentCount++;
      await q(
        `UPDATE r_invitation_guest
            SET sent_on = CURRENT_TIMESTAMP, sent_via = 'vikiora_api', updated_on = CURRENT_TIMESTAMP
          WHERE id = $1 AND invitation_id = $2`,
        [g.id, inv.id],
      );
    } else {
      failedCount++;
    }
  }

  if (sentCount > 0) {
    await q(
      `UPDATE m_invitation
          SET api_blasts_used = COALESCE(api_blasts_used, 0) + $2, updated_on = CURRENT_TIMESTAMP
        WHERE id = $1`,
      [inv.id, sentCount],
    );
  }

  return json({
    ok: true,
    mode: 'vikiora_api',
    dispatchMode,
    sent: sentCount,
    failed: failedCount,
    skippedInvalid,
    apiBlastsUsed: used + sentCount,
    apiBlastsRemaining: Math.max(0, plan.autoApiQuota - (used + sentCount)),
  });
}
