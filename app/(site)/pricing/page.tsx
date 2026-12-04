import type { Metadata } from 'next';
import Link from 'next/link';
import EventPassPricing from '@/components/EventPassPricing';
import { PRICING_SUMMARY_NOTE } from '@/lib/plans';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Pricing — Pay Once Per Template',
  description:
    'Free live preview and customization before payment. Transparent one-time price on every template (₹99–₹249) with 5 photos included and optional add-ons.',
};

export default function Pricing() {
  return (
    <>
      <EventPassPricing />
      <div className="panel" style={{ marginTop: 24 }}>
        <h3>What&apos;s Included With Every Template</h3>
        <p className="muted" style={{ margin: 0 }}>{PRICING_SUMMARY_NOTE}</p>
      </div>
      <p style={{ marginTop: 20 }}>
        <Link className="btn primary" href="/templates">Browse Templates &amp; Prices →</Link>
      </p>
    </>
  );
}
