import Link from 'next/link';
import type { ReceivedInvitationItem } from '@/lib/received-invites';

type Props = {
  items: ReceivedInvitationItem[];
};

function mapsHref(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function countdownLabel(days: number): string {
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

export default function HappeningTodayBanner({ items }: Props) {
  if (!items || items.length === 0) return null;

  const todayItems = items.filter((i) => i.isToday);

  if (todayItems.length > 0) {
    return (
      <section
        aria-label="Functions happening today"
        style={{
          marginBottom: 22,
          padding: '16px 20px',
          borderRadius: 18,
          border: '1px solid rgba(125, 31, 61, 0.28)',
          background: 'linear-gradient(135deg, #fff6f0 0%, #fffdf9 60%, #fdf4e3 100%)',
          boxShadow: '0 8px 24px rgba(125, 31, 61, 0.08)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 12,
          }}
        >
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <span
              className="ep-active-pill"
              style={{ background: '#7d1f3d', color: '#fff', fontWeight: 700 }}
            >
              ● Happening Today
            </span>
            <span className="small muted">
              {todayItems.length === 1
                ? 'You have a celebration today'
                : `You have ${todayItems.length} celebrations today`}
            </span>
          </div>
          <Link href="/account" className="small" style={{ color: '#7d1f3d', fontWeight: 600 }}>
            View all invitations ({items.length}) →
          </Link>
        </div>

        <div style={{ display: 'grid', gap: 10 }}>
          {todayItems.slice(0, 3).map((item) => {
            const fn = item.todayFunctions[0] ?? item.nextFunction;
            const inviteHref = item.inviteCode
              ? `/i/${item.slug}?g=${encodeURIComponent(item.inviteCode)}`
              : `/i/${item.slug}`;
            const mapTarget = fn.where || item.mapQuery || item.venueName;

            return (
              <div
                key={item.invitationId}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 14,
                  flexWrap: 'wrap',
                  padding: '12px 14px',
                  borderRadius: 12,
                  background: '#ffffff',
                  border: '1px solid rgba(125, 31, 61, 0.14)',
                }}
              >
                <div style={{ minWidth: 220, flex: '1 1 300px' }}>
                  <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 2 }}>
                    {item.title} — <span style={{ color: '#7d1f3d' }}>{fn.name}</span>
                  </div>
                  <div className="muted small">
                    {fn.when}
                    {fn.where ? ` · ${fn.where}` : ''}
                    {item.role === 'organizer' ? ' · Your Hosted Event' : ''}
                  </div>
                </div>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <Link href={inviteHref} className="btn primary small" target="_blank">
                    Open Invite →
                  </Link>
                  {mapTarget && (
                    <a
                      href={mapsHref(mapTarget)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn small"
                    >
                      Directions
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // Nothing today — show a compact strip for the soonest upcoming function
  const next = items[0];
  const fn = next.nextFunction;
  const inviteHref = next.inviteCode
    ? `/i/${next.slug}?g=${encodeURIComponent(next.inviteCode)}`
    : `/i/${next.slug}`;

  return (
    <section
      aria-label="Next upcoming invitation"
      style={{
        marginBottom: 20,
        padding: '12px 18px',
        borderRadius: 14,
        border: '1px solid rgba(184, 137, 58, 0.32)',
        background: '#fffaf1',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
        flexWrap: 'wrap',
      }}
    >
      <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <span
          className="ep-active-pill"
          style={{ background: '#f5efe2', color: '#6b4d16', fontWeight: 600 }}
        >
          {countdownLabel(next.daysUntilNext)}
        </span>
        <span style={{ fontSize: 14 }}>
          <strong>{next.title}</strong> · {fn.name} ({fn.when})
          {fn.where ? ` · ${fn.where}` : ''}
        </span>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <Link href={inviteHref} className="btn primary small" target="_blank">
          Open Invite
        </Link>
        <Link href="/account" className="btn small">
          My Invitations ({items.length})
        </Link>
      </div>
    </section>
  );
}
