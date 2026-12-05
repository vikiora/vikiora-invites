import * as XLSX from 'xlsx';
import { getInvitationByKey, q } from '@/lib/db';
import { err } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function safeCsvCell(v: unknown): string {
  const s = String(v ?? '');
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

function mapReplyLabel(r: string | null): string {
  if (r === 'yes') return 'Attending';
  if (r === 'no') return 'Not Attending';
  if (r === 'maybe') return 'Maybe';
  return 'Pending';
}

/**
 * GET /api/guests/export?key=<manage_key>&format=csv|xlsx
 * Owner-only export of all guests (including self-added) with RSVP statuses, headcounts, functions, and timestamps.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const key = (searchParams.get('key') || '').trim();
  const format = searchParams.get('format') === 'xlsx' ? 'xlsx' : 'csv';

  const inv = key ? await getInvitationByKey(key) : null;
  if (!inv) return err('Not found', 404);

  const rows = await q<any>(
    `SELECT guest_name, whatsapp_number, side_group, COALESCE(max_headcount, 1) AS max_headcount,
            COALESCE(source, 'imported') AS source, sent_on, opened_at, open_count,
            reply_status, headcount, rsvp_events, rsvp_note, rsvp_source, rsvp_on
       FROM r_invitation_guest
      WHERE invitation_id = $1
      ORDER BY is_unlisted ASC, side_group ASC NULLS LAST, guest_name ASC`,
    [inv.id],
  );

  const data = rows.map((r: any) => ({
    Name: safeCsvCell(r.guest_name),
    Phone: safeCsvCell(r.whatsapp_number || ''),
    'Group / Side': safeCsvCell(r.side_group || ''),
    'Max Headcount': Number(r.max_headcount ?? 1),
    Source: safeCsvCell(r.source || 'imported'),
    'Sent At': r.sent_on ? new Date(r.sent_on).toISOString() : '',
    'Opened At': r.opened_at ? new Date(r.opened_at).toISOString() : '',
    'Open Count': Number(r.open_count ?? 0),
    'RSVP Status': mapReplyLabel(r.reply_status),
    'RSVP Headcount': r.headcount ?? '',
    'RSVP Functions': safeCsvCell(Array.isArray(r.rsvp_events) ? r.rsvp_events.join('; ') : ''),
    'RSVP Note': safeCsvCell(r.rsvp_note || ''),
    'RSVP Source': safeCsvCell(r.rsvp_source || ''),
    'Responded At': r.rsvp_on ? new Date(r.rsvp_on).toISOString() : '',
  }));

  const safeSlug = (inv.slug || 'guests').replace(/[^a-z0-9-_]/gi, '');

  if (format === 'xlsx') {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Guests');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    return new Response(new Uint8Array(buf), {
      status: 200,
      headers: {
        'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'content-disposition': `attachment; filename="${safeSlug}-guests.xlsx"`,
        'cache-control': 'no-store',
      },
    });
  }

  const ws = XLSX.utils.json_to_sheet(data);
  const csv = XLSX.utils.sheet_to_csv(ws);
  return new Response(csv, {
    status: 200,
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${safeSlug}-guests.csv"`,
      'cache-control': 'no-store',
    },
  });
}
