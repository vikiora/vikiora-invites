import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Terms' };

export default function Terms() {
  return (
    <article className="prose">
      <h1>Terms of use</h1>
      <div className="notice">This is a starting draft. Have a lawyer review it, together with your refund policy, before you launch.</div>
      <h2>Your content</h2>
      <p>You confirm that you own, or have permission to use, every photo, video and piece of text you add, and that you have permission from every guest you add to a guest list. Music must be licensed or royalty-free.</p>
      <h2>What we may remove</h2>
      <p>We may take down an invitation that is abusive, unlawful or infringes someone&apos;s rights. Every invitation has a way to report it.</p>
      <h2>Payments and refunds</h2>
      <p>Plans are paid once per invitation. You can edit your invitation until the event. Refund rules to be added.</p>
      <h2>Using WhatsApp</h2>
      <p>Send invitations only to people who would expect to hear from you. You are responsible for the messages you send from your own WhatsApp account.</p>
    </article>
  );
}
