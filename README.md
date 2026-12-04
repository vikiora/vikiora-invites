# Invite Platform (Phase 1)

A website where families pick an invitation template (wedding, birthday, anniversary), fill in a form, pay by UPI, and send each guest a personal link on WhatsApp. The host sees who opened the invitation and who replied.

This is the Phase 1 build from the Master Brief. It is built with Next.js 15, Postgres, sharp (photo resizing), Amazon S3 (files), Razorpay (UPI) and Google AdSense (ads).

## Run it on your computer

You need Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local      # the defaults work for local testing
npm run dev
```

Open http://localhost:3000. With the defaults:

- A Postgres database runs inside the app and saves to `./.data` (testing only).
- Photos and videos are saved to `./.data/uploads` (testing only).
- `PRICING_ENABLED` defaults to `false`: every invitation gets the full feature set up to the Family limits, with no payment buttons or price text, and payment API routes return `503` ("Payments are not enabled.").
- Set `PRICING_ENABLED=true` to turn on paid plans. With `PAYMENT_MODE=mock`, the "Pay by UPI" buttons unlock plans without taking money.

Try it: open **Templates**, choose a template, fill the form, save, and share from the management page. To try paid plan gating, set `PRICING_ENABLED=true` in `.env.local`.

## Check that everything works

```bash
npm run build

# With pricing off (default):
PRICING_ENABLED=false CRON_SECRET=testsecret npm start       # in one terminal
STAGE=free CRON_SECRET=testsecret npm run test:flow          # in another

# With pricing on (mock payments):
PRICING_ENABLED=true PAYMENT_MODE=mock CRON_SECRET=testsecret npm start
STAGE=mock CRON_SECRET=testsecret npm run test:flow
```

The test script runs 58 checks: creating invitations, photo upload and resizing, plan limits, guest list, personal links, open tracking, RSVP, payments in test mode, video upload, the WhatsApp preview tags, the calendar file, cleanup, and deletion.

## Put it online

1. **Database.** Create a Postgres database (Supabase and Neon both have free plans). Set `DATABASE_URL`, and `PGSSL=require` if the host needs it. Tables are created automatically on first use.
2. **Files.** Create an S3 bucket in the Mumbai region (`ap-south-1`) and a CloudFront distribution in front of it. Set `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` and `S3_PUBLIC_BASE` (the CloudFront address). The bucket needs:
   - Public read through CloudFront only (keep the bucket itself private).
   - A CORS rule so browsers can upload videos directly:
     ```json
     [{ "AllowedOrigins": ["https://invites.vikiora.com"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 600 }]
     ```
   - Optional lifecycle rule: expire objects under `u/` and `v/` after about 200 days as a safety net.
3. **Pricing & Payments.** Set `PRICING_ENABLED=false` (default) to keep everything free with full Family limits. When ready to charge, set `PRICING_ENABLED=true` (all prices and limits live in `lib/plans.ts`), create Razorpay API keys and a webhook pointing to `https://invites.vikiora.com/api/pay/webhook` for the event `payment.captured`, set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and remove `PAYMENT_MODE=mock`. **Never leave `PAYMENT_MODE=mock` on in production.** With no keys and no `PAYMENT_MODE`, payments are switched off in production.
4. **Site address.** Set `NEXT_PUBLIC_SITE_URL` to the real https address **before building**. WhatsApp previews depend on it.
5. **Ads.** Set the AdSense variables. Check Google's policy on pages made by users before turning on ads for free invitations.
6. **Daily cleanup.** Set `CRON_SECRET` to a long random value. `vercel.json` already schedules `/api/cron/cleanup` every day on Vercel. On other hosts, call that address daily with the header `Authorization: Bearer <CRON_SECRET>`. It deletes invitations, guest data and files 90 days after the event.
7. **Music.** Put royalty-free mp3 files in `public/music` and list them in `lib/music.ts`. The Family plan can then choose a track.

Deploy to Vercel (or any Node host) with the usual `npm run build` and `npm start`.

### Test the WhatsApp preview
After deploying, create an invitation, then paste its link into a WhatsApp chat without sending. A large card with the invitation cover should appear within about 10 seconds. If only a small preview appears, check that `NEXT_PUBLIC_SITE_URL` is correct and that the page is reachable from the internet.

## Where things are

| What | Where |
| --- | --- |
| Plan prices, limits, and `PRICING_ENABLED` | `lib/plans.ts` |
| Template designs (data only) | `data/templates/*.ts` |
| Template registry and types | `lib/templates.ts`, `lib/template-types.ts` |
| Opening animations (CSS-only, reduced-motion aware) | `components/Gate.tsx`, `components/gates.css` |
| Invitation page shown to guests | `components/InvitationView.tsx`, `components/invitation.css`, `app/i/[slug]` |
| WhatsApp cover image and bundled Latin/Devanagari fonts | `app/i/[slug]/opengraph-image.tsx`, `public/fonts/` |
| Create and edit form with live preview | `components/CreateForm.tsx` |
| Host dashboard | `components/Dashboard.tsx`, `app/(site)/manage/[key]` |
| Database tables | `lib/db.ts` |
| Photo and video storage | `lib/storage.ts`, `app/api/upload`, `app/api/video` |
| Payments | `lib/payments.ts`, `app/api/pay/*` |
| Ads | `components/AdSlot.tsx` |
| Hindi and English wording | `lib/i18n.ts` |

To add a template, add a data-only file in `data/templates/<id>.ts` and add one import line in `lib/templates.ts`. If it needs a new opening animation, add the markup to `components/Gate.tsx` and CSS to `components/gates.css`. No other code is needed.

## What is not built yet

- **Paid sending through the WhatsApp Business API, and reminders.** Phase 1 uses one-tap `wa.me` links from the host's own phone.
- **Reseller panel** for printing shops and planners.
- **Languages other than English and Hindi.**
- **Printed-card QR with live updates.** The QR code is generated, but there is no "venue changed" banner yet.
- **Accounts.** Hosts manage an invitation through a private link. Anyone with that link can edit it, so treat it like a password. The "Your invitations on this phone" list is saved in the browser only.
- **Excel upload.** Hosts paste a list or load a CSV file (save the Excel sheet as CSV).
- **Music files.** The player is built, but no tracks are included.

## Things to know

- The Razorpay and S3 code paths follow the providers' documented flows but were **not tested against live accounts**. The local test mode and local storage paths were tested. Test with Razorpay's test keys and a test bucket first.
- The built-in database is for local testing on one machine. Use `DATABASE_URL` for anything real.
- The cover image bundles `public/fonts/NotoSans-Regular.ttf` and `public/fonts/NotoSansDevanagari-Regular.ttf` so Latin and Devanagari names render offline in WhatsApp previews without blank boxes. Other Indian scripts (Tamil, Telugu, Bengali, etc.) need their own `.ttf` font added to `public/fonts/` and loaded in `app/i/[slug]/opengraph-image.tsx`.
- Photos uploaded but never saved into an invitation are not deleted automatically. Use the S3 lifecycle rule above.
- Rate limiting is kept in memory, which suits one server. Use a shared store such as Redis if you run several.
- Privacy and terms pages are drafts. Have a lawyer review them against India's data protection law, and add GST details, a refund policy and a support address before launch.
- The brand name is a placeholder. Set `NEXT_PUBLIC_BRAND_NAME`.

## Personal WhatsApp Invitations (`wa.me`) & `/r/:token` RSVP

Invitations are always sent from the **host's own personal WhatsApp** via `https://wa.me/{phone}?text=...` links — no WhatsApp Business API, no bots, and zero automated sending.

### How to test on a phone
1. Open your invitation's management page (`/manage/<key>`) on Chrome (Android) or Safari (iOS).
2. Go to **+ Import / Add Guests**, download the sample `.xlsx` or `.csv`, add your own test phone number, review the validation preview, and click **Save Valid Guests**.
3. Open **Message Template** to customize the text (supports Kannada, Hindi, and emojis; `{invite_link}` is required).
4. Switch to **Send Invitations** and tap **Send** on your test guest:
   - The row optimistically marks as **Sent** and opens your personal WhatsApp directly to that chat with the pre-filled message and short `/r/<token>` link.
   - Tap Send in WhatsApp, then switch back to Chrome — the screen automatically scrolls to and highlights the next unsent guest.
5. Open the `/r/<token>` link in a browser:
   - WhatsApp shows a 1200×630 Open Graph preview card (link-preview crawlers like `WhatsApp` and `facebookexternalhit` are ignored so open counts stay accurate).
   - Submit an RSVP (Attending / Maybe / Not attending, headcount up to `max_headcount`, functions, and note).
   - Tap **"Not [Name]? Tap here to RSVP separately"** to test forwarded-guest `self_added` RSVPs without overwriting the original guest.
6. Return to `/manage/<key>` to see live counts, per-function headcounts, the **Self-Added** tab (Approve / Merge / Remove), **Mark RSVP** manually, and **Export Excel / CSV**.

Run the automated unit tests anytime with:
```bash
npm run test:rsvp
```
