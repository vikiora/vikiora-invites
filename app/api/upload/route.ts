import sharp from 'sharp';
import { getInvitationByKey } from '@/lib/db';
import { invitePrefix, putObject } from '@/lib/storage';
import { clientIp, err, id, json, rateLimit } from '@/lib/util';

export const runtime = 'nodejs';
const MAX_BYTES = 8 * 1024 * 1024;

/**
 * Photo upload. The browser shrinks the photo first, so files are small.
 * We check it is a real image, fix its rotation, and save two sizes as WebP.
 */
export async function POST(req: Request) {
  if (!rateLimit(`upload:${clientIp(req)}`, 80, 3_600_000)) return err('Too many uploads. Please try later.', 429);
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return err('No file.');
  if (file.size > MAX_BYTES) return err('Photo is too large. Maximum 8 MB.');
  const input = Buffer.from(await file.arrayBuffer());
  let large: Buffer, small: Buffer;
  try {
    const base = sharp(input, { failOn: 'error', limitInputPixels: 80_000_000 }).rotate();
    large = await base.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    small = await base.clone().resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  } catch {
    return err('This file is not a valid photo.');
  }
  const rawKey = typeof form?.get('key') === 'string' ? String(form.get('key')).trim() : '';
  const inv = rawKey ? await getInvitationByKey(rawKey) : null;
  const prefix = inv ? `${invitePrefix(inv.id)}photos` : `invites/draft-${new Date().toISOString().slice(0, 7).replace('-', '')}/photos`;
  const name = id(10).replace(/[^A-Za-z0-9]/g, 'x');
  const url = await putObject(`${prefix}/${name}-1600.webp`, large, 'image/webp');
  await putObject(`${prefix}/${name}-800.webp`, small, 'image/webp');
  return json({ url });
}
