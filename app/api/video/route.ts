import { createHmac, timingSafeEqual } from 'crypto';
import { getInvitationByKey } from '@/lib/db';
import { effectivePlan, isPricingEnabled } from '@/lib/plans';
import { invitePrefix, presignPut, publicUrl, putObject, usingS3 } from '@/lib/storage';
import { clientIp, err, id, json, rateLimit } from '@/lib/util';

export const runtime = 'nodejs';
const MAX_VIDEO = 50 * 1024 * 1024; // suggested limit from the Master Brief
const TYPES: Record<string, string> = { 'video/mp4': 'mp4', 'video/webm': 'webm' };
const secret = () => process.env.CRON_SECRET || 'dev-only-secret';
const sign = (key: string, exp: number) => createHmac('sha256', secret()).update(`${key}|${exp}`).digest('hex');

/**
 * Step 1 (POST): the host asks to upload a video. Family plan only.
 * With S3 the browser uploads straight to S3. In local test mode it uploads to PUT /api/video.
 */
export async function POST(req: Request) {
  if (!rateLimit(`video:${clientIp(req)}`, 10, 3_600_000)) return err('Too many uploads. Please try later.', 429);
  const body = await req.json().catch(() => null);
  const inv = body?.key ? await getInvitationByKey(String(body.key)) : null;
  if (!inv) return err('Not found', 404);
  if ((isPricingEnabled() && inv.plan === 'free') || !effectivePlan(inv.plan).video) {
    return err('Complete payment to unlock custom video uploads.', 402);
  }
  const ext = TYPES[String(body.contentType)];
  if (!ext) return err('Use an MP4 or WebM video.');
  if (!(Number(body.size) > 0) || Number(body.size) > MAX_VIDEO) return err('Video is too large. Maximum 50 MB.');
  const objectKey = `${invitePrefix(inv.public_uid || String(inv.id))}video/${id(10).replace(/[^A-Za-z0-9]/g, 'x')}.${ext}`;
  if (usingS3()) {
    return json({ mode: 's3', uploadUrl: await presignPut(objectKey, String(body.contentType)), fileUrl: publicUrl(objectKey) });
  }
  const exp = Date.now() + 600_000;
  return json({
    mode: 'local',
    uploadUrl: `/api/video?k=${encodeURIComponent(objectKey)}&exp=${exp}&sig=${sign(objectKey, exp)}`,
    fileUrl: publicUrl(objectKey),
  });
}

/** Local test mode only: receives the video body. */
export async function PUT(req: Request) {
  if (usingS3()) return err('Not available', 404);
  const url = new URL(req.url);
  const k = url.searchParams.get('k') || '';
  const exp = Number(url.searchParams.get('exp'));
  const sig = url.searchParams.get('sig') || '';
  const good = sign(k, exp);
  if ((!k.startsWith('invites/') && !k.startsWith('v/')) || k.includes('..') || exp < Date.now() || sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) {
    return err('Upload link expired.', 403);
  }
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length > MAX_VIDEO) return err('Video is too large.', 413);
  await putObject(k, buf, req.headers.get('content-type') || 'video/mp4');
  return json({ ok: true });
}
