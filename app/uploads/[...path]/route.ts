import { readLocal, usingS3 } from '@/lib/storage';

export const runtime = 'nodejs';
const TYPES: Record<string, string> = {
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  avif: 'image/avif',
  mp4: 'video/mp4',
  webm: 'video/webm',
};

/** Serves locally stored files in test mode. In production, R2 / S3 serves the files instead. */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (usingS3()) return new Response('Not found', { status: 404 });
  const { path } = await params;
  const key = path.join('/');
  const buf = await readLocal(key);
  if (!buf) return new Response('Not found', { status: 404 });
  const ext = (key.split('.').pop() || '').toLowerCase();
  const type = TYPES[ext] || 'application/octet-stream';
  const headers: Record<string, string> = { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable', 'accept-ranges': 'bytes' };
  const range = req.headers.get('range');
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    if (m) {
      const start = m[1] ? Number(m[1]) : 0;
      const end = m[2] ? Math.min(Number(m[2]), buf.length - 1) : buf.length - 1;
      if (start <= end && start < buf.length) {
        return new Response(new Uint8Array(buf.subarray(start, end + 1)), {
          status: 206,
          headers: { ...headers, 'content-range': `bytes ${start}-${end}/${buf.length}`, 'content-length': String(end - start + 1) },
        });
      }
    }
  }
  return new Response(new Uint8Array(buf), { headers: { ...headers, 'content-length': String(buf.length) } });
}
