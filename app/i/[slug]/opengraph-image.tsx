import { readFileSync } from 'fs';
import { join } from 'path';
import { ImageResponse } from 'next/og';
import { getInvitationBySlug } from '@/lib/db';
import { getTemplate } from '@/lib/templates';
import { buildEventTitle, isInvitationExpired } from '@/lib/expiry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Invitation';

import { siteUrl } from '@/lib/util';

type FontSpec = { name: string; data: Buffer | ArrayBuffer; style: 'normal'; weight: 400 };
let cachedFonts: FontSpec[] | undefined;

async function getOgFonts(): Promise<FontSpec[]> {
  if (cachedFonts !== undefined) return cachedFonts;
  const list: FontSpec[] = [];
  const load = async (name: string, file: string) => {
    try {
      const data = readFileSync(join(process.cwd(), 'public', 'fonts', file));
      list.push({ name, data, style: 'normal', weight: 400 });
      return;
    } catch {
      /* fallback to HTTPS fetch on Cloudflare Workers */
    }
    try {
      const res = await fetch(`${siteUrl()}/fonts/${file}`);
      if (res.ok) {
        list.push({ name, data: await res.arrayBuffer(), style: 'normal', weight: 400 });
      }
    } catch {
      /* optional fallback */
    }
  };
  await load('NotoLatin', 'NotoSans-Regular.ttf');
  await load('NotoDevanagari', 'NotoSansDevanagari-Regular.ttf');
  cachedFonts = list;
  return list;
}

/**
 * The cover image WhatsApp shows. 1200x630, a small PNG (well under Meta's 300 KB limit).
 * Bundles NotoSans-Regular.ttf and NotoSansDevanagari-Regular.ttf so both Latin and Devanagari render cleanly.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const inv = await getInvitationBySlug(slug);
  if (inv && isInvitationExpired(inv)) {
    const fonts = await getOgFonts();
    const fontFamily = fonts.length ? `${fonts.map((f) => f.name).join(', ')}, sans-serif` : 'sans-serif';
    const title = inv.event_title || buildEventTitle(inv.config);
    return new ImageResponse(
      (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg,#6e1834,#3b0c1c)', padding: 40, fontFamily }}>
          <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', border: '3px solid #e4c98f', borderRadius: 24, color: '#fff', textAlign: 'center', padding: 40 }}>
            <div style={{ fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: '#e4c98f', display: 'flex' }}>Privacy-First Archive</div>
            <div style={{ fontSize: 72, marginTop: 24, lineHeight: 1.15, display: 'flex' }}>{title}</div>
            <div style={{ fontSize: 30, marginTop: 24, opacity: 0.9, display: 'flex' }}>This celebration has concluded.</div>
          </div>
        </div>
      ),
      { ...size, ...(fonts.length ? { fonts } : {}) },
    );
  }
  const tpl = inv ? getTemplate(inv.config.template) : undefined;
  const colors = tpl?.colors ?? ['#7d1f3d', '#b43a5c', '#e4c98f'];
  const isHi = inv?.config.language === 'hi';
  const bg = `linear-gradient(135deg, ${colors[0]}, ${colors[1] ?? colors[0]})`;
  const names = inv ? inv.config.names.join('  &  ') : 'Invitation';
  const label = inv
    ? (isHi
      ? {
        wedding: 'शुभ विवाह निमंत्रण',
        engagement: 'सगाई समारोह निमंत्रण',
        birthday: 'जन्मदिन निमंत्रण',
        anniversary: 'वर्षगांठ निमंत्रण',
        housewarming: 'गृह प्रवेश निमंत्रण',
        celebration: 'विशेष उत्सव निमंत्रण',
      }
      : {
        wedding: 'You are invited to the wedding of',
        engagement: 'You are invited to the engagement of',
        birthday: 'You are invited to the birthday of',
        anniversary: 'You are invited to the anniversary of',
        housewarming: 'You are invited to the housewarming of',
        celebration: 'You are invited to celebrate with',
      }
    )[inv.config.occasion]
    : '';
  const date = inv
    ? new Intl.DateTimeFormat(isHi ? 'hi-IN' : 'en-IN', {
      timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    }).format(new Date(inv.config.dateTime))
    : '';
  const gold = colors[1] ?? '#e4c98f';
  const fonts = await getOgFonts();
  const fontFamily = fonts.length ? `${fonts.map((f) => f.name).join(', ')}, sans-serif` : 'sans-serif';

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: bg, padding: 40, fontFamily }}>
        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', border: `3px solid ${gold}`, borderRadius: 24, color: '#fff', textAlign: 'center', padding: 40 }}>
          <div style={{ fontSize: 28, letterSpacing: isHi ? 0 : 6, textTransform: isHi ? 'none' : 'uppercase', opacity: 0.9, display: 'flex' }}>{label}</div>
          <div style={{ fontSize: names.length > 22 ? 78 : 104, marginTop: 24, lineHeight: 1.15, display: 'flex' }}>{names}</div>
          <div style={{ width: 120, height: 3, background: gold, marginTop: 34, display: 'flex' }} />
          <div style={{ fontSize: 34, marginTop: 30, display: 'flex' }}>{date}</div>
          <div style={{ fontSize: 28, marginTop: 10, opacity: 0.9, display: 'flex' }}>{inv?.config.venue.name}</div>
        </div>
      </div>
    ),
    {
      ...size,
      ...(fonts.length ? { fonts } : {}),
    },
  );
}
