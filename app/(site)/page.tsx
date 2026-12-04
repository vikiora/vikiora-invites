import type { Metadata } from 'next';
import Link from 'next/link';
import { getTemplates } from '@/lib/templates';
import { getVideoTemplates } from '@/lib/video-templates';
import { getSessionUser } from '@/lib/auth';
import { getUpcomingForHomepage, type ReceivedInvitationItem } from '@/lib/received-invites';
import { BRAND } from '@/lib/brand';
import HomeCategoryExplorer from '@/components/HomeCategoryExplorer';
import EventPassPricing from '@/components/EventPassPricing';
import PersonalizeLocaleSection from '@/components/PersonalizeLocaleSection';
import HomeVideoShowcase from '@/components/HomeVideoShowcase';
import HappeningTodayBanner from '@/components/HappeningTodayBanner';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `${BRAND} — Make Every Moment Inviting.`,
  description:
    'Create and personalize stunning digital invitations for weddings, birthdays, and milestones—and share them instantly with the people who matter most.',
};

const FEATURES = [
  {
    icon: '✦',
    title: 'Grand Opening Animations',
    text: 'Every invite opens with a royal envelope, palace doors, boarding pass, mandala, or floral wreath — never a boring PDF.',
  },
  {
    icon: '💬',
    title: 'Personal WhatsApp Links',
    text: 'Greet every guest by name ("Dear Ramesh Mama") and send directly from your own WhatsApp with one tap per family.',
  },
  {
    icon: '✓',
    title: 'Live Open & RSVP Tracking',
    text: 'See exactly who opened your invitation and collect family headcounts, blessings, and notes in real time.',
  },
  {
    icon: '🪷',
    title: 'Multi-Event Indian Suites',
    text: 'Include Haldi, Mehendi, Sangeet, Pheras, Muhurtham, and Reception — each with time, venue, Google Maps, and dress code.',
  },
  {
    icon: 'अ',
    title: 'English & हिन्दी Native',
    text: 'Full Hindi and English wording, Devanagari typography, and crisp Devanagari WhatsApp cover previews built right in.',
  },
  {
    icon: '📸',
    title: 'Photos, Own Video & Print QR',
    text: 'Add your couple photo gallery, upload your own invite video, and download a print-ready QR code for physical cards.',
  },
];

const FAQS = [
  {
    q: 'Do my guests need to install an app to open the invitation?',
    a: 'No. Your invitation opens straight inside their phone browser when they tap your WhatsApp link, with the full opening animation, countdown, venue map, and RSVP.',
  },
  {
    q: 'How does the invitation look when I share it on WhatsApp?',
    a: 'Every invitation automatically generates a rich 1200×630 cover card with your names (in English or Hindi), date, and venue so it appears as a large preview card in WhatsApp.',
  },
  {
    q: 'Can I greet each guest or family by name?',
    a: 'Yes. Add your guest list in the host dashboard (with guest permission) and each person gets a unique link that greets them personally and lets you see when they opened it.',
  },
  {
    q: 'What happens to my guest list and photos after the wedding?',
    a: 'We protect your family’s privacy. You can delete your invitation anytime, and all invitations, guest lists, RSVPs, and uploaded files are automatically deleted 90 days after the event.',
  },
];

export default async function HomePage() {
  const templates = getTemplates();
  const videos = getVideoTemplates();

  let upcomingItems: ReceivedInvitationItem[] = [];
  try {
    const user = await getSessionUser();
    if (user) {
      upcomingItems = await getUpcomingForHomepage({ id: user.id, mobile: user.mobile });
    }
  } catch {
    upcomingItems = [];
  }

  return (
    <>
      <HappeningTodayBanner items={upcomingItems} />

      {/* Hero */}
      <section className="hero-v2">
        <div className="hero-copy">
          <div className="hero-pill">
            <span className="hero-dot" aria-hidden="true" />
            Animated Digital Invitations · English &amp; हिन्दी
          </div>
          <h1>
            Make Every Moment <em>Inviting.</em>
          </h1>
          <p className="lead">
            Create and personalize stunning digital invitations for weddings, birthdays, and milestones—and share them instantly with the people who matter most.
          </p>
          <div className="hero-actions">
            <a className="btn primary lg" href="#occasions">Browse by Occasion</a>
            <Link className="btn lg" href="/create">Create Your Invite</Link>
          </div>
          <div className="hero-trust">
            <span>✓ Opens right in WhatsApp</span>
            <span>✓ Multi-event itineraries</span>
            <span>✓ No app needed</span>
          </div>
        </div>

        <div className="hero-visual" aria-label="Live invitation preview mockup">
          <div className="hero-glow" aria-hidden="true" />
          <div className="hero-phone">
            <div className="hero-phone-notch" aria-hidden="true" />
            <div className="hero-phone-screen">
              <div className="hp-top">TOGETHER WITH THEIR FAMILIES</div>
              <div className="hp-arch">
                <div className="hp-mono">A&amp;A</div>
                <div className="hp-dear">Dear Ramesh Mama</div>
                <div className="hp-names">
                  Aarav
                  <span>&amp;</span>
                  Ananya
                </div>
                <div className="hp-date">Fri, 12 Feb 2027 · Jaipur</div>
                <Link className="hp-demo-btn" href="/demo/royal-durbar">Try Interactive Demo &rarr;</Link>
              </div>
              <div className="hp-events">
                <span>Haldi</span>
                <span>Mehendi</span>
                <span>Sangeet</span>
                <span>Wedding</span>
              </div>
            </div>
          </div>

          <div className="float-card float-top">
            <span className="fc-dot ok" />
            <div>
              <b>Ramesh Mama opened</b>
              <small>Personal WhatsApp link · 2m ago</small>
            </div>
          </div>
          <div className="float-card float-bot">
            <span className="fc-dot gold" />
            <div>
              <b>RSVP: Joyfully Accept</b>
              <small>4 guests attending · + Blessings</small>
            </div>
          </div>
        </div>
      </section>

      {/* Personalize Your Invitation — Global Country & Language Selector */}
      <PersonalizeLocaleSection />

      {/* Dynamic Rotating Video Invitations Showcase (auto-cycles all videos from VIDEO_TEMPLATES) */}
      <HomeVideoShowcase videos={videos} />

      {/* Category-first Occasion Explorer */}
      <section className="section">
        <div className="sec-head">
          <div>
            <div className="eyebrow">Explore by Occasion</div>
            <h2>Choose your celebration</h2>
            <p className="muted" style={{ margin: '6px 0 0', maxWidth: '54ch' }}>
              Pick an occasion below to browse all matching animated templates — from royal multi-day weddings to 25th &amp; 50th anniversaries, Griha Pravesh housewarmings, engagements, and birthdays.
            </p>
          </div>
          <Link className="btn small" href="/templates">All {templates.length} templates &rarr;</Link>
        </div>

        <HomeCategoryExplorer templates={templates} />
      </section>

      {/* Features Bento */}
      <section className="section">
        <div className="sec-head center-head">
          <div className="eyebrow">Built for Indian Celebrations</div>
          <h2>Everything a host needs, in one link</h2>
        </div>
        <div className="fgrid">
          {FEATURES.map((f) => (
            <div className="fcard" key={f.title}>
              <div className="fcard-icon" aria-hidden="true">{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="section">
        <div className="how-box">
          <div className="sec-head center-head">
            <div className="eyebrow">Ready in Minutes</div>
            <h2>How it works</h2>
          </div>
          <ol className="steps-v2">
            <li>
              <b>1. Pick a template</b>
              <span>Try live demos of royal envelopes, palace doors, boarding passes, mandalas, and more.</span>
            </li>
            <li>
              <b>2. Add your details</b>
              <span>Enter couple names, events, venue, photos, and optional video with instant live preview.</span>
            </li>
            <li>
              <b>3. Share on WhatsApp</b>
              <span>Send one shared link or personal guest links from your own phone and watch opens &amp; RSVPs roll in.</span>
            </li>
          </ol>
        </div>
      </section>

      {/* One-Time Event Pass Pricing */}
      <section className="section" id="pricing">
        <EventPassPricing />
      </section>

      {/* FAQ */}
      <section className="section">
        <div className="sec-head center-head">
          <div className="eyebrow">Common Questions</div>
          <h2>Good to know before you start</h2>
        </div>
        <div className="faq-list">
          {FAQS.map((item) => (
            <details className="faq-item" key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="section">
        <div className="cta-banner">
          <div className="eyebrow" style={{ color: '#f4d99b' }}>Start in 2 Minutes</div>
          <h2>Make your invitation unforgettable</h2>
          <p>Preview your names, events, and opening animation right away — no signup required.</p>
          <div className="hero-actions" style={{ justifyContent: 'center' }}>
            <Link className="btn cta-light lg" href="/templates">Browse Templates</Link>
            <Link className="btn cta-ghost lg" href="/create">Start Creating</Link>
          </div>
        </div>
      </section>
    </>
  );
}
