import Link from 'next/link';

export default function TokenNotFound() {
  return (
    <main className="site container" style={{ padding: '64px 20px', textAlign: 'center', maxWidth: 520 }}>
      <div className="panel" style={{ padding: '36px 24px' }}>
        <div className="eyebrow">Invitation Not Found</div>
        <h1 style={{ margin: '8px 0 10px', fontSize: 28 }}>This invitation link isn&apos;t valid</h1>
        <p className="muted" style={{ margin: '0 0 20px' }}>
          The link may have expired or been mistyped. Please ask the host to resend your personal WhatsApp invitation link.
        </p>
        <Link href="/" className="btn primary">
          Visit Vikiora Invites
        </Link>
      </div>
    </main>
  );
}
