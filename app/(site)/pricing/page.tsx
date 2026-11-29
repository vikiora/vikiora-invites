import type { Metadata } from 'next';
import Link from 'next/link';
import EventPassPricing from '@/components/EventPassPricing';
import { SENDING_ADDON_NOTE } from '@/lib/plans';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Event Pass Pricing',
  description: 'One-time Event Pass pricing with no monthly subscription: Free ₹0, Silver ₹299, Gold ₹699, Platinum ₹1,499.',
};

export default function Pricing() {
  return (
    <>
      <EventPassPricing />
      <div className="panel" style={{ marginTop: 28 }}>
        <h3>WhatsApp Sending Included</h3>
        <p className="muted" style={{ margin: 0 }}>{SENDING_ADDON_NOTE}</p>
      </div>
      <p style={{ marginTop: 20 }}>
        <Link className="btn primary" href="/templates">Choose a template</Link>
      </p>
    </>
  );
}
