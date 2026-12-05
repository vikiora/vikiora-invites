import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { buildEventTitle } from '@/lib/expiry';
import { getReceivedInvitationsForMobile } from '@/lib/received-invites';
import { isPricingEnabled } from '@/lib/plans';
import { siteUrl } from '@/lib/util';
import type { InviteConfig } from '@/lib/types';
import AccountDashboard, {
  type AccountContact,
  type AccountInvitationSummary,
} from '@/components/AccountDashboard';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'My Invitations — Vikiora Invites',
  robots: { index: false, follow: false },
};

type InvListRow = {
  id: string;
  slug: string;
  manage_key: string;
  event_title: string | null;
  occasion: string;
  template_code: string;
  plan: string;
  is_expired: number;
  event_on: string | null;
  expires_on: string | null;
  created_on: string;
  view_count: number;
  config_json: InviteConfig;
  guest_count: string;
  opened_count: string;
  rsvp_count: string;
};

type ContactListRow = {
  id: string;
  guest_name: string;
  whatsapp_number: string;
  default_group: string | null;
  default_note: string | null;
  created_on: string;
};

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login?next=/account');
  }

  const [invRows, contactRows, receivedInvitations] = await Promise.all([
    q<InvListRow>(
      `SELECT
         i.id,
         i.slug,
         i.manage_key,
         i.event_title,
         i.occasion,
         i.template_code,
         i.plan,
         i.is_expired,
         i.event_on,
         i.expires_on,
         i.created_on,
         i.view_count,
         i.config_json,
         COUNT(g.id) FILTER (WHERE g.is_unlisted = 0) AS guest_count,
         COUNT(g.id) FILTER (WHERE g.is_unlisted = 0 AND g.open_count > 0) AS opened_count,
         COUNT(g.id) FILTER (WHERE g.reply_status IS NOT NULL) AS rsvp_count
       FROM m_invitation i
       LEFT JOIN r_invitation_guest g ON g.invitation_id = i.id
      WHERE i.user_id = $1
      GROUP BY i.id
      ORDER BY i.created_on DESC
      LIMIT 100`,
      [user.id],
    ),
    q<ContactListRow>(
      `SELECT id, guest_name, whatsapp_number, default_group, default_note, created_on
         FROM m_guest_contact
        WHERE user_id = $1 AND is_active = 1
        ORDER BY default_group ASC NULLS LAST, guest_name ASC`,
      [user.id],
    ),
    getReceivedInvitationsForMobile(user.mobile),
  ]);

  const invitations: AccountInvitationSummary[] = invRows.map((r) => ({
    id: String(r.id),
    slug: r.slug,
    manageKey: r.manage_key,
    title: r.event_title || (r.config_json ? buildEventTitle(r.config_json) : r.slug),
    occasion: r.occasion,
    template: r.template_code,
    plan: r.plan,
    isExpired: Number(r.is_expired) === 1,
    eventAt: r.event_on,
    expiresAt: r.expires_on,
    createdAt: r.created_on,
    viewCount: Number(r.view_count || 0),
    guestCount: Number(r.guest_count || 0),
    openedCount: Number(r.opened_count || 0),
    rsvpCount: Number(r.rsvp_count || 0),
  }));

  const contacts: AccountContact[] = contactRows.map((c) => ({
    id: String(c.id),
    guestName: c.guest_name,
    whatsappNumber: c.whatsapp_number,
    defaultGroup: c.default_group || '',
    defaultNote: c.default_note || '',
    createdOn: c.created_on,
  }));

  return (
    <AccountDashboard
      user={{
        displayName: user.displayName,
        email: user.email,
        mobile: user.mobile,
        authProvider: user.authProvider,
      }}
      siteUrl={siteUrl()}
      pricingEnabled={isPricingEnabled()}
      invitations={invitations}
      receivedInvitations={receivedInvitations}
      initialContacts={contacts}
    />
  );
}
