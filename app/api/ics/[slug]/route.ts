import { getInvitationBySlug } from '@/lib/db';
import { isInvitationExpired } from '@/lib/expiry';

const fmt = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, (m) => `\\${m}`).replace(/\n/g, '\\n');

/** A calendar file guests can tap to add the event to Apple, Google or Outlook calendars. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const inv = await getInvitationBySlug(slug);
  if (!inv || isInvitationExpired(inv)) return new Response('Not found', { status: 404 });
  const c = inv.config;
  const start = new Date(c?.dateTime || '');
  if (Number.isNaN(start.getTime())) return new Response('Not found', { status: 404 });
  const end = new Date(start.getTime() + 3 * 3600_000);
  const title = c.occasion === 'birthday' ? `${c.names[0]}'s birthday` : `${c.names.join(' & ')} ${c.occasion}`;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Invite Platform//EN', 'BEGIN:VEVENT',
    `UID:${inv.id}@invite`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(title)}`, `LOCATION:${esc(`${c.venue.name}, ${c.venue.address}`)}`, 'END:VEVENT', 'END:VCALENDAR',
  ];
  return new Response(lines.join('\r\n'), {
    headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': `attachment; filename="${slug}.ics"` },
  });
}
