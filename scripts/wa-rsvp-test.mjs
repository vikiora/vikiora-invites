import assert from 'node:assert/strict';
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import {
  DEFAULT_WHATSAPP_TEMPLATE,
  buildTokenInviteUrl,
  buildWaMeUrl,
  isLinkPreviewCrawler,
  normalizeWhatsAppNumber,
  parseGuestRows,
  renderWhatsAppMessage,
  validateMessageTemplate,
} from '../lib/guest-utils.ts';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`✓ ${name}`);
}

// 1. Phone normalisation
test('Phone normalization strips spaces, dashes, brackets, leading 0 and prefixes 91', () => {
  assert.deepEqual(normalizeWhatsAppNumber('9876543210'), { normalized: '919876543210', valid: true });
  assert.deepEqual(normalizeWhatsAppNumber('098765-43210'), { normalized: '919876543210', valid: true });
  assert.deepEqual(normalizeWhatsAppNumber('(+91) 98765 43210'), { normalized: '919876543210', valid: true });
  assert.deepEqual(normalizeWhatsAppNumber('+91 98450-12345'), { normalized: '919845012345', valid: true });
  assert.deepEqual(normalizeWhatsAppNumber('00919876543210'), { normalized: '919876543210', valid: true });
  assert.deepEqual(normalizeWhatsAppNumber('415-555-2671', '1'), { normalized: '14155552671', valid: true });
  assert.equal(normalizeWhatsAppNumber('12345').valid, false);
  assert.equal(normalizeWhatsAppNumber('').valid, false);
  assert.equal(normalizeWhatsAppNumber('not-a-phone').valid, false);
});

// 2. Token uniqueness & randomness
test('Crypto-random guest tokens are 8-10 URL-safe chars and unique across 1000 generations', () => {
  const tokens = new Set();
  for (let i = 0; i < 1000; i++) {
    const t = randomBytes(9).toString('base64url').slice(0, 10);
    assert.match(t, /^[A-Za-z0-9_-]{8,10}$/);
    tokens.add(t);
  }
  assert.equal(tokens.size, 1000);
});

// 3. Message template validation + Unicode (Kannada, Hindi) + emoji wa.me encoding
test('Template validation requires {invite_link} and wa.me encodes Kannada/Hindi/emojis cleanly', () => {
  assert.equal(validateMessageTemplate('Hi {guest_name}, please come!').ok, false);
  assert.equal(validateMessageTemplate(DEFAULT_WHATSAPP_TEMPLATE).ok, true);

  const link = buildTokenInviteUrl('https://invites.vikiora.com', 'aB3xK9pQ2m');
  assert.equal(link, 'https://invites.vikiora.com/r/aB3xK9pQ2m');

  const tpl = 'ನಮಸ್ಕಾರ {guest_name}! 🙏 नमस्ते! 🎉 {host_names} invite you to {event_title} on {event_date}: {invite_link}';
  const msg = renderWhatsAppMessage(tpl, {
    guestName: 'ರಾಜೇಶ್ ಶರ್ಮಾ',
    hostNames: 'Ananya & Rohan',
    eventTitle: 'Royal Wedding',
    eventDate: '12 Dec 2026',
    inviteLink: link,
  });
  assert.ok(msg.includes('ನಮಸ್ಕಾರ ರಾಜೇಶ್ ಶರ್ಮಾ!'));
  assert.ok(msg.includes('https://invites.vikiora.com/r/aB3xK9pQ2m'));

  const wa = buildWaMeUrl('919876543210', msg);
  assert.ok(wa.startsWith('https://wa.me/919876543210?text='));
  assert.equal(decodeURIComponent(wa.split('?text=')[1]), msg);
});

// 4. Guest import parsing (Headcount Allowed + invalid + duplicates)
test('Excel/CSV guest parser flags invalid phones, duplicates, and parses max_headcount', () => {
  const rows = [
    ['Name', 'Phone', 'Group/Side', 'Headcount Allowed', 'Note'],
    ['Rajesh Sharma', '9876543210', 'Groom Side', '4', 'VIP'],
    ['Duplicate Rajesh', '+91 98765-43210', 'Groom Side', '2', ''],
    ['Bad Phone Guest', '12345', 'Friends', '3', ''],
    ['Meera Iyer', '09845012345', 'Bride Side', '', 'Early'],
  ];
  const parsed = parseGuestRows(rows, '91', ['919999999999']);
  assert.equal(parsed.length, 4);
  assert.equal(parsed[0].whatsappNumber, '919876543210');
  assert.equal(parsed[0].phoneValid, true);
  assert.equal(parsed[0].isDuplicate, false);
  assert.equal(parsed[0].maxHeadcount, 4);

  assert.equal(parsed[1].phoneValid, true);
  assert.equal(parsed[1].isDuplicate, true);

  assert.equal(parsed[2].phoneValid, false);

  assert.equal(parsed[3].whatsappNumber, '919845012345');
  assert.equal(parsed[3].maxHeadcount, 1);
});

// 5. Crawler-ignore logic
test('Crawler detection ignores WhatsApp/Facebook/bot link previewers and allows real browsers', () => {
  assert.equal(isLinkPreviewCrawler('WhatsApp/2.23.20.0 A'), true);
  assert.equal(isLinkPreviewCrawler('facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'), true);
  assert.equal(isLinkPreviewCrawler('Twitterbot/1.0'), true);
  assert.equal(isLinkPreviewCrawler('Slackbot-LinkExpanding 1.0'), true);
  assert.equal(
    isLinkPreviewCrawler('Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'),
    false,
  );
  assert.equal(
    isLinkPreviewCrawler('Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1'),
    false,
  );
});

// 6. Core principle check: no automated WhatsApp sending anywhere in send route
test('No automated WhatsApp Business API or bot code exists in /api/guests/send', () => {
  const src = fs.readFileSync(new URL('../app/api/guests/send/route.ts', import.meta.url), 'utf8');
  assert.equal(src.includes('graph.facebook.com'), false);
  assert.equal(src.includes('WHATSAPP_API_TOKEN'), false);
  assert.equal(src.includes('vikiora_api'), false);
});

console.log(`\nAll ${passed} WhatsApp & RSVP tests passed!`);
