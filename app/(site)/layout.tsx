import Link from 'next/link';
import { BRAND } from '@/lib/brand';
import { isPricingEnabled } from '@/lib/plans';
import HeaderLocaleSwitcher from '@/components/HeaderLocaleSwitcher';
import HeaderAuthMenu from '@/components/HeaderAuthMenu';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const pricingOn = isPricingEnabled();
  const comingSoon = process.env.NEXT_PUBLIC_COMING_SOON === 'true';
  return (
    <>
      {comingSoon && (
        <div className="coming-soon-bar" role="status" aria-live="polite">
          <div className="container coming-soon-inner">
            <span className="cs-badge">✦ Coming Soon</span>
            <span>
              <strong>Vikiora Invites</strong> is currently in early preview — explore our designs &amp; bookmark <b>invites.vikiora.com</b>. Full launch &amp; bookings opening soon!
            </span>
          </div>
        </div>
      )}
      <header className="site-header">
        <div className="container">
          <Link href="/" className="brand">
            <span className="brand-mark" aria-hidden="true">✦</span>
            {BRAND}
          </Link>
          <nav className="nav" aria-label="Main">
            <Link href="/templates">HTML Invites</Link>
            <Link href="/videos">Video Invites</Link>
            <Link href="/pricing">{pricingOn ? 'Pricing' : 'Features'}</Link>
            <Link href="/guides">Guides</Link>
            <HeaderLocaleSwitcher />
            <HeaderAuthMenu />
            <Link href="/create" className="cta">Create Invite</Link>
          </nav>
        </div>
      </header>
      <main className="site container">{children}</main>
      <footer className="site-footer">
        <div className="container footer-grid">
          <div>
            <div className="brand" style={{ fontSize: 22 }}>{BRAND}</div>
            <p className="muted small" style={{ margin: '6px 0 0', maxWidth: '34ch' }}>
              Handcrafted Indian digital invitations with opening animations, personal WhatsApp links, and RSVP tracking.
            </p>
          </div>
          <div className="footer-links">
            <Link href="/templates">HTML Invites</Link>
            <Link href="/videos">Video Invites</Link>
            <Link href="/create">Create</Link>
            <Link href="/pricing">{pricingOn ? 'Pricing' : 'Features'}</Link>
            <Link href="/guides">Guides</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </div>
          <div className="muted small">&copy; {new Date().getFullYear()} {BRAND}</div>
        </div>
      </footer>
    </>
  );
}
