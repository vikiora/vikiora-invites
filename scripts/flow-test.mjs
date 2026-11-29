// End-to-end check of the main flows against a running server.
// Usage:  STAGE=off  node scripts/flow-test.mjs   (server started with PRICING_ENABLED=true and without PAYMENT_MODE)
//         STAGE=free CRON_SECRET=testsecret node scripts/flow-test.mjs   (server started with PRICING_ENABLED=false)
//         STAGE=mock CRON_SECRET=testsecret node scripts/flow-test.mjs   (server started with PRICING_ENABLED=true PAYMENT_MODE=mock and the same CRON_SECRET)
import sharp from 'sharp';

const BASE = process.env.BASE || 'http://localhost:3000';
const STAGE = process.env.STAGE || 'mock';
let passed = 0, failed = 0;

function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok   ', name); }
  else { failed++; console.log('  FAIL ', name, extra); }
}
const post = (path, body, method = 'POST') =>
  fetch(BASE + path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

const decodeHtml = (s) => s
  .replace(/&quot;/g, '"')
  .replace(/&#x27;|&#39;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&');

const extractSrcDoc = (html) => {
  const m = html.match(/srcdoc="([^"]*)"/i);
  return m ? decodeHtml(m[1]) : html;
};

const config = {
  occasion: 'wedding', template: 'royal-durbar', language: 'en',
  names: ['Aarav', 'Ananya'], parents: ['Mr. A Sharma', 'Mr. V Mehta'],
  dateTime: '2027-02-12T20:30',
  venue: { name: 'Raj Vilas Palace', address: 'Amer Road, Jaipur', mapQuery: 'Raj Vilas Palace Jaipur' },
  events: [
    { name: 'Mehendi', when: 'Thu 11 Feb', where: 'Courtyard', dressCode: 'Green' },
    { name: 'Wedding', when: 'Fri 12 Feb', where: 'Mandap', dressCode: '' },
  ],
  photos: [], video: null, music: null, closingLine: 'With love', hashtag: '#Test',
};

async function main() {
  console.log(`Stage: ${STAGE}`);

  // Validation
  let r = await post('/api/invitations', { config: { ...config, venue: { name: '', address: '' } } });
  check('rejects an invitation without a venue (400)', r.status === 400);
  r = await post('/api/invitations', { config: { ...config, template: 'nope' } });
  check('rejects an unknown template (400)', r.status === 400);

  // Create
  r = await post('/api/invitations', { config, ownerName: 'Test Host', ownerPhone: '98450 12345' });
  const inv = await r.json();
  check('creates an invitation (200)', r.status === 200 && inv.slug && inv.manageKey, JSON.stringify(inv));
  const { slug, manageKey } = inv;

  // Photo upload
  const png = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: '#b43a5c' } }).png().toBuffer();
  const fd = new FormData();
  fd.append('file', new Blob([png], { type: 'image/png' }), 'p.png');
  r = await fetch(BASE + '/api/upload', { method: 'POST', body: fd });
  const up = await r.json();
  check('uploads a photo and returns a -1600.webp url', r.status === 200 && up.url?.endsWith('-1600.webp'), JSON.stringify(up));
  const big = await fetch(up.url.replace(/^https?:\/\/[^/]+/, BASE));
  const small = await fetch(up.url.replace('-1600.webp', '-800.webp').replace(/^https?:\/\/[^/]+/, BASE));
  check('serves the 1600 px photo as image/webp', big.status === 200 && big.headers.get('content-type') === 'image/webp');
  check('serves the 800 px photo', small.status === 200);
  const bad = new FormData();
  bad.append('file', new Blob(['not an image'], { type: 'image/png' }), 'x.png');
  r = await fetch(BASE + '/api/upload', { method: 'POST', body: bad });
  check('rejects a file that is not a photo (400)', r.status === 400);

  r = await post(`/api/invitations/${manageKey}`, { config: { ...config, photos: [up.url, 'https://evil.example/x.jpg'] }, ownerName: 'Test Host' }, 'PUT');
  check('saves the invitation with the photo', r.status === 200);
  r = await fetch(`${BASE}/api/invitations/${manageKey}`);
  const saved = await r.json();
  check('drops photo links that are not ours', saved.config.photos.length === 1 && saved.config.photos[0] === up.url);
  check('stores the date with India time', saved.config.dateTime === '2027-02-12T20:30:00+05:30', saved.config.dateTime);

  // Guest page and WhatsApp preview tags
  r = await fetch(`${BASE}/i/${slug}`);
  let html = await r.text();
  check('guest page loads (200)', r.status === 200);
  check('page has og:title', /property="og:title"/.test(html));
  check('page has og:image', /property="og:image"/.test(html));
  check('og:url has no guest code', new RegExp(`property="og:url" content="[^"]*/i/${slug}"`).test(html));
  let doc = extractSrcDoc(html);
  if (STAGE === 'free') {
    check('pricing off: shows all event cards immediately', (doc.match(/data-event-card="true"/g) || []).length === 2);
    check('pricing off: hides watermark footer', /data-has-ads="false"/.test(html));
    check('pricing off: shows RSVP immediately', /data-has-rsvp="true"/.test(html));
    const stripScripts = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, '');
    const pr = stripScripts(await (await fetch(`${BASE}/pricing`)).text());
    check('pricing off: /pricing has no rupee prices', !/₹|\bRs\.?\s?\d/.test(pr));
    const tp = stripScripts(await (await fetch(`${BASE}/templates`)).text());
    check('pricing off: /templates has no rupee prices', !/₹|\bRs\.?\s?\d/.test(tp));
    const mg = await (await fetch(`${BASE}/manage/${manageKey}`)).text();
    check('pricing off: dashboard has no Pay by UPI button', !/Pay by UPI/.test(mg));
  } else {
    check('free plan shows only 1 event card', (doc.match(/data-event-card="true"/g) || []).length === 1, String((doc.match(/data-event-card="true"/g) || []).length));
    check('free plan shows the watermark footer', /data-has-ads="true"/.test(html));
    check('free plan hides RSVP', /data-has-rsvp="false"/.test(html));
  }
  r = await fetch(`${BASE}/i/${slug}/opengraph-image`);
  const og = Buffer.from(await r.arrayBuffer());
  check('cover image is a PNG under 600 KB', r.status === 200 && r.headers.get('content-type') === 'image/png' && og.length < 600 * 1024, `${r.status} ${og.length}`);
  r = await fetch(`${BASE}/i/does-not-exist`);
  check('unknown invitation gives 404', r.status === 404);

  // Plan gating
  if (STAGE !== 'free') {
    r = await post('/api/guests', { key: manageKey, consent: true, guests: [{ name: 'X' }] });
    check('free plan cannot add guests (402)', r.status === 402);
    r = await post('/api/rsvp', { slug, name: 'X', reply: 'yes' });
    check('free plan cannot take RSVPs (403)', r.status === 403);
  }

  // Safety checks
  r = await fetch(`${BASE}/uploads/..%2F..%2Fpackage.json`);
  check('blocks path tricks in /uploads', r.status === 404 || r.status === 400);
  r = await post('/api/pay/webhook', { event: 'payment.captured' });
  if (STAGE === 'free') {
    check('pricing off: webhook returns payments not enabled (503)', r.status === 503);
    r = await post('/api/pay/order', { key: manageKey, plan: 'personal' });
    const oErr = await r.json();
    check('pricing off: order route returns payments not enabled (503)', r.status === 503 && /not enabled/i.test(oErr.error || ''), JSON.stringify(oErr));
    r = await post('/api/pay/mock', { paymentId: 'x' });
    check('pricing off: mock route returns payments not enabled (503)', r.status === 503);
    r = await post('/api/pay/verify', { orderId: 'x', paymentId: 'y', signature: 'z' });
    check('pricing off: verify route returns payments not enabled (503)', r.status === 503);
  } else {
    check('webhook rejects a bad signature (400)', r.status === 400);
  }
  r = await fetch(`${BASE}/api/cron/cleanup`);
  check('cleanup refuses without a secret', r.status === 503 || r.status === 401);

  // Payments
  if (STAGE !== 'free') {
    r = await post('/api/pay/order', { key: manageKey, plan: 'personal' });
    if (STAGE === 'off') {
      check('payments are off in production without keys (503)', r.status === 503);
      r = await post('/api/pay/mock', { paymentId: 'x' });
      check('mock payment endpoint is closed (404)', r.status === 404);
      console.log(`\n${passed} passed, ${failed} failed`);
      process.exit(failed ? 1 : 0);
    }
    const order = await r.json();
    check('creates a Personal order for ₹249', r.status === 200 && order.mode === 'mock' && order.amount === 249, JSON.stringify(order));
    r = await post('/api/pay/mock', { paymentId: order.paymentId });
    check('unlocks the Personal plan', r.status === 200);
    r = await post('/api/pay/order', { key: manageKey, plan: 'basic' });
    check('cannot buy a lower plan (400)', r.status === 400);
    r = await post('/api/pay/order', { key: manageKey, plan: 'family' });
    const o2 = await r.json();
    check('Family upgrade costs the difference, ₹200', o2.amount === 200, JSON.stringify(o2));
  }

  // Guests
  r = await post('/api/guests', { key: manageKey, consent: false, guests: [{ name: 'Ramesh Mama' }] });
  check('guests need consent (400)', r.status === 400);
  r = await post('/api/guests', { key: manageKey, consent: true, guests: [
    { name: 'Ramesh Mama', relationship: 'Uncle', phone: '98450 12345' },
    { name: 'Sunita Aunty', phone: '9886054321' },
    { name: 'Kiran' },
  ] });
  check('adds 3 guests', r.status === 200 && (await r.json()).added === 3);

  r = await fetch(`${BASE}/manage/${manageKey}`);
  html = await r.text();
  check('dashboard loads and lists guests', r.status === 200 && /Ramesh Mama/.test(html) && /Sunita Aunty/.test(html));
  check('dashboard stores phone with country code', /\+919845012345/.test(html));
  const code = (html.match(/%3Fg%3D([A-Za-z0-9_-]{10})/) || [])[1];
  // personal link codes are only in the page when the client builds them, so read them from the database through the page data
  const codeFromFlight = (html.match(/\\"code\\":\\"([A-Za-z0-9_-]{10})\\"/) || [])[1];
  const guestCode = code || codeFromFlight;
  check('found a personal guest code', !!guestCode);

  r = await fetch(`${BASE}/i/${slug}?g=${guestCode}`);
  html = await r.text();
  doc = extractSrcDoc(html);
  check('personal link greets the guest by name', /Ramesh Mama|Sunita Aunty|Kiran/.test(doc));
  check('personal page shows no watermark footer', /data-has-ads="false"/.test(html));
  if (STAGE !== 'free') {
    check('Personal plan still shows 1 event card', (doc.match(/data-event-card="true"/g) || []).length === 1);
  }
  check('Personal plan shows RSVP', /data-has-rsvp="true"/.test(html));
  r = await fetch(`${BASE}/i/${slug}?g=WRONGCODE12`);
  html = await r.text();
  doc = extractSrcDoc(html);
  check('wrong guest code shows the invitation without a greeting', r.status === 200 && !/Ramesh Mama|Sunita Aunty|Kiran/.test(doc));

  // Tracking and RSVP
  r = await post('/api/track', { slug, g: guestCode, type: 'opened' });
  check('records an open', r.status === 200);
  r = await post('/api/rsvp', { slug, g: guestCode, reply: 'yes', people: 3, note: 'Blessings' });
  check('records an RSVP for the guest', r.status === 200);
  r = await post('/api/rsvp', { slug, name: 'Cousin Raj', reply: 'maybe', people: 2 });
  check('records an RSVP from an unlisted person', r.status === 200);
  r = await post('/api/rsvp', { slug, reply: 'yes' });
  check('RSVP without a name is refused (400)', r.status === 400);
  r = await fetch(`${BASE}/manage/${manageKey}`);
  html = await r.text();
  check('dashboard shows 1 of 3 guests opened', /1(<!-- -->)?\/(<!-- -->)?3/.test(html));
  check('dashboard shows the reply from the unlisted person', /Cousin Raj/.test(html));

  // Family plan: video and many events
  if (STAGE !== 'free') {
    r = await post('/api/pay/order', { key: manageKey, plan: 'family' });
    const o3 = await r.json();
    await post('/api/pay/mock', { paymentId: o3.paymentId });
  }
  r = await post('/api/video', { key: manageKey, contentType: 'video/mp4', size: 1000 });
  const v = await r.json();
  check('Family plan can start a video upload', r.status === 200 && v.mode === 'local', JSON.stringify(v));
  r = await fetch(BASE + v.uploadUrl, { method: 'PUT', headers: { 'content-type': 'video/mp4' }, body: Buffer.alloc(1000, 1) });
  check('uploads the video', r.status === 200);
  r = await post('/api/video', { key: manageKey, contentType: 'video/mp4', size: 80 * 1024 * 1024 });
  check('refuses a video over 50 MB (400)', r.status === 400);
  r = await post('/api/video', { key: manageKey, contentType: 'application/pdf', size: 100 });
  check('refuses a non-video file (400)', r.status === 400);
  r = await post(`/api/invitations/${manageKey}`, { config: { ...config, photos: [up.url], video: v.fileUrl }, ownerName: 'Test Host' }, 'PUT');
  check('saves the video on the invitation', r.status === 200);
  r = await fetch(`${BASE}/i/${slug}`);
  html = await r.text();
  doc = extractSrcDoc(html);
  check('Family page shows both events', (doc.match(/data-event-card="true"/g) || []).length === 2);
  check('Family page includes the video', /<video[^>]+src="[^"]+\.mp4"/.test(doc));
  r = await fetch(v.fileUrl.replace(/^https?:\/\/[^/]+/, BASE), { headers: { range: 'bytes=0-9' } });
  check('video supports range requests (206)', r.status === 206);

  // Calendar file
  r = await fetch(`${BASE}/api/ics/${slug}`);
  const ics = await r.text();
  check('calendar file has the right start time (UTC)', /DTSTART:20270212T150000Z/.test(ics), ics.split('\n').find((l) => l.startsWith('DTSTART')));

  // Housekeeping
  if (process.env.CRON_SECRET) {
    r = await fetch(`${BASE}/api/cron/cleanup`, { headers: { authorization: 'Bearer wrong' } });
    check('cleanup rejects a wrong secret (401)', r.status === 401);
    r = await fetch(`${BASE}/api/cron/cleanup`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
    check('cleanup runs with the right secret (200)', r.status === 200);
  }

  // Delete everything
  r = await post(`/api/invitations/${manageKey}`, {}, 'DELETE');
  check('host can delete the invitation', r.status === 200);
  r = await fetch(`${BASE}/i/${slug}`);
  check('deleted invitation gives 404', r.status === 404);
  r = await fetch(up.url.replace(/^https?:\/\/[^/]+/, BASE));
  check('deleted invitation removes its photos', r.status === 404);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
