import { getSessionUser } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { err, json, normalizePhone } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ContactRow = {
  id: string;
  guest_name: string;
  whatsapp_number: string;
  default_group: string | null;
  default_note: string | null;
  created_on: string;
};

function mapContact(r: ContactRow) {
  return {
    id: String(r.id),
    guestName: r.guest_name,
    whatsappNumber: r.whatsapp_number,
    defaultGroup: r.default_group || '',
    defaultNote: r.default_note || '',
    createdOn: r.created_on,
  };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return err('Please sign in first.', 401);

  const [savedRows, prevGuestRows] = await Promise.all([
    q<ContactRow>(
      `SELECT id, guest_name, whatsapp_number, default_group, default_note, created_on
         FROM m_guest_contact
        WHERE user_id = $1 AND is_active = 1
        ORDER BY default_group ASC NULLS LAST, guest_name ASC`,
      [user.id],
    ),
    q<{
      id: string;
      guest_name: string;
      whatsapp_number: string;
      side_group: string | null;
      custom_note: string | null;
      created_on: string;
    }>(
      `SELECT DISTINCT ON (g.whatsapp_number)
              g.id, g.guest_name, g.whatsapp_number, g.side_group, g.custom_note, g.created_on
         FROM r_invitation_guest g
         JOIN m_invitation i ON i.id = g.invitation_id
        WHERE i.user_id = $1
          AND g.is_unlisted = 0
          AND g.whatsapp_number IS NOT NULL
          AND g.whatsapp_number <> ''
        ORDER BY g.whatsapp_number, g.updated_on DESC NULLS LAST, g.created_on DESC`,
      [user.id],
    ).catch(() => []),
  ]);

  const byPhone = new Map<string, ReturnType<typeof mapContact>>();
  for (const r of savedRows) {
    const mapped = mapContact(r);
    const digits = mapped.whatsappNumber.replace(/\D/g, '');
    if (digits) byPhone.set(digits, mapped);
  }
  for (const g of prevGuestRows) {
    const digits = (g.whatsapp_number || '').replace(/\D/g, '');
    if (!digits || byPhone.has(digits)) continue;
    byPhone.set(digits, {
      id: `prev-${g.id}`,
      guestName: g.guest_name,
      whatsappNumber: g.whatsapp_number,
      defaultGroup: g.side_group || '',
      defaultNote: g.custom_note || '',
      createdOn: g.created_on,
    });
  }

  const contacts = Array.from(byPhone.values()).sort((a, b) =>
    a.defaultGroup.localeCompare(b.defaultGroup) || a.guestName.localeCompare(b.guestName),
  );
  return json({ contacts });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return err('Please sign in first.', 401);

  const body = await req.json().catch(() => null);
  const guestName = typeof body?.guestName === 'string' ? body.guestName.trim().slice(0, 100) : '';
  const whatsappNumber = normalizePhone(typeof body?.whatsappNumber === 'string' ? body.whatsappNumber : '');
  const defaultGroup =
    typeof body?.defaultGroup === 'string' && body.defaultGroup.trim()
      ? body.defaultGroup.trim().slice(0, 60)
      : null;
  const defaultNote =
    typeof body?.defaultNote === 'string' && body.defaultNote.trim()
      ? body.defaultNote.trim().slice(0, 200)
      : null;

  if (!guestName) return err('Guest name is required.', 400);
  if (!whatsappNumber) return err('Enter a valid WhatsApp number (with country code or 10-digit mobile).', 400);

  const row = await one<ContactRow>(
    `INSERT INTO m_guest_contact (user_id, guest_name, whatsapp_number, default_group, default_note, is_active)
     VALUES ($1, $2, $3, $4, $5, 1)
     ON CONFLICT (user_id, whatsapp_number)
     DO UPDATE SET
       guest_name = EXCLUDED.guest_name,
       default_group = EXCLUDED.default_group,
       default_note = EXCLUDED.default_note,
       is_active = 1,
       updated_on = CURRENT_TIMESTAMP
     RETURNING id, guest_name, whatsapp_number, default_group, default_note, created_on`,
    [user.id, guestName, whatsappNumber, defaultGroup, defaultNote],
  );

  if (!row) return err('Could not save contact.', 500);
  return json({ contact: mapContact(row) }, 201);
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return err('Please sign in first.', 401);

  const { searchParams } = new URL(req.url);
  let id = (searchParams.get('id') || '').trim();
  if (!id) {
    const body = await req.json().catch(() => null);
    id = String(body?.id || '').trim();
  }
  if (!id || !/^\d+$/.test(id)) return err('Valid contact id is required.', 400);

  await q(
    `UPDATE m_guest_contact
        SET is_active = 0, updated_on = CURRENT_TIMESTAMP
      WHERE id = $1 AND user_id = $2`,
    [id, user.id],
  );

  return json({ ok: true, deletedId: id });
}
