import { getSessionUser, normalizeMobile } from '@/lib/auth';
import { one } from '@/lib/db';
import { err, json } from '@/lib/util';

export const dynamic = 'force-dynamic';

/**
 * POST /api/auth/mobile
 * Links or updates the signed-in user's WhatsApp/mobile number so received
 * invitations sent to their mobile number appear automatically in their account.
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return err('Please sign in first.', 401);

  let body: { mobile?: unknown };
  try {
    body = await req.json();
  } catch {
    return err('Invalid JSON body.', 400);
  }

  const mobile = normalizeMobile(body.mobile);
  if (!mobile) {
    return err('Please enter a valid 10-digit Indian mobile number or international number with country code.', 400);
  }

  const clash = await one<{ id: string }>(
    `SELECT id FROM m_user WHERE mobile_no = $1 AND id <> $2`,
    [mobile, user.id],
  );
  if (clash) {
    return err('This mobile number is already linked to another Vikiora account.', 409);
  }

  const updated = await one<{ mobile_no: string | null }>(
    `UPDATE m_user
        SET mobile_no = $2,
            updated_on = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING mobile_no`,
    [user.id, mobile],
  );

  return json({ ok: true, mobile: updated?.mobile_no || mobile });
}
