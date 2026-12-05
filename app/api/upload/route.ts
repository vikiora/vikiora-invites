import { getSessionUser } from '@/lib/auth';
import { getInvitationByKey } from '@/lib/db';
import { invitePrefix, putObject } from '@/lib/storage';
import { clientIp, err, id, json, rateLimit } from '@/lib/util';

export const runtime = 'nodejs';
const MAX_BYTES = 8 * 1024 * 1024;

function isImageMagic(buf: Buffer): { ok: boolean; mime: string } {
  if (buf.length < 12) return { ok: false, mime: '' };
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ok: true, mime: 'image/jpeg' };
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ok: true, mime: 'image/png' };
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { ok: true, mime: 'image/webp' };
  return { ok: false, mime: '' };
}

/**
 * Photo upload. The browser shrinks the photo first, so files are small.
 * We check it is a real image, fix its rotation with sharp when available (Node),
 * or store the validated image directly in serverless Workers runtimes.
 */
export async function POST(req: Request) {
  if (!rateLimit(`upload:${clientIp(req)}`, 80, 3_600_000)) return err('Too many uploads. Please try later.', 429);
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return err('No file.');
  if (file.size > MAX_BYTES) return err('Photo is too large. Maximum 8 MB.');
  const input = Buffer.from(await file.arrayBuffer());

  let large: Buffer = input;
  let small: Buffer = input;
  let contentType = 'image/webp';

  let sharpFn: ((...args: any[]) => any) | null = null;
  try {
    const mod = await import('sharp');
    sharpFn = mod.default ?? (mod as unknown as (...args: any[]) => any);
  } catch {
    sharpFn = null;
  }

  if (sharpFn) {
    try {
      const base = sharpFn(input, { failOn: 'error', limitInputPixels: 80_000_000 }).rotate();
      large = await base.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
      small = await base.clone().resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
    } catch {
      return err('This file is not a valid photo.');
    }
  } else {
    const magic = isImageMagic(input);
    if (!magic.ok) return err('This file is not a valid photo.');
    contentType = magic.mime;
  }

  const rawKey = typeof form?.get('key') === 'string' ? String(form.get('key')).trim() : '';
  const inv = rawKey ? await getInvitationByKey(rawKey) : null;
  if (!inv) {
    const user = await getSessionUser();
    if (!user) return err('Please sign in to upload photos.', 401);
  }
  const prefix = inv ? `${invitePrefix(inv.public_uid || String(inv.id))}photos` : `invites/draft-${new Date().toISOString().slice(0, 7).replace('-', '')}/photos`;
  const name = id(10).replace(/[^A-Za-z0-9]/g, 'x');
  const url = await putObject(`${prefix}/${name}-1600.webp`, large, contentType);
  await putObject(`${prefix}/${name}-800.webp`, small, contentType);
  return json({ url });
}
