import { promises as fs } from 'fs';
import path from 'path';
import { siteUrl } from './util';

/**
 * Files go to Cloudflare R2 / S3 when S3_BUCKET is set, otherwise to ./.data/uploads (local dev).
 * Keys look like: customers/{customerId}/invitations/{invUid}/{category}/{stdFilename}
 * or legacy: invites/{invUid}/...
 */
const LOCAL_DIR = path.resolve(process.env.UPLOAD_DIR || './.data/uploads');

export const usingS3 = () => !!process.env.S3_BUCKET;

export function publicUrl(key: string): string {
  if (usingS3()) {
    const base =
      process.env.S3_PUBLIC_BASE ||
      process.env.R2_PUBLIC_BASE ||
      `https://${process.env.S3_BUCKET}.s3.${process.env.S3_REGION || 'ap-south-1'}.amazonaws.com`;
    return `${base.replace(/\/$/, '')}/${key}`;
  }
  return `${siteUrl()}/uploads/${key}`;
}

/** Turns a stored URL back into its storage key, or null if the URL is not ours. */
export function keyFromUrl(url: string): string | null {
  const bases = [publicUrl('')];
  // Local files are also referenced by relative path in some places.
  bases.push('/uploads/');
  for (const b of bases) if (url.startsWith(b)) return url.slice(b.length);
  return null;
}

async function s3() {
  const { S3Client } = await import('@aws-sdk/client-s3');
  const endpoint = process.env.S3_ENDPOINT || process.env.R2_ENDPOINT || undefined;
  return new S3Client({
    region: process.env.S3_REGION || (endpoint ? 'auto' : 'ap-south-1'),
    endpoint,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: process.env.S3_ACCESS_KEY_ID
      ? { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '' }
      : undefined,
  });
}

export async function putObject(key: string, body: Buffer, contentType: string): Promise<string> {
  if (usingS3()) {
    const { PutObjectCommand } = await import('@aws-sdk/client-s3');
    await (await s3()).send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET!,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
  } else {
    const file = path.join(LOCAL_DIR, key);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, body);
  }
  return publicUrl(key);
}

/** For large files such as video. The browser uploads straight to R2/S3 with this short-lived link. */
export async function presignPut(key: string, contentType: string): Promise<string> {
  const { PutObjectCommand } = await import('@aws-sdk/client-s3');
  const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
  return getSignedUrl(
    await s3(),
    new PutObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key, ContentType: contentType }),
    { expiresIn: 600 },
  );
}

/** Short-lived signed GET URL for private Cloudflare R2 / S3 buckets (falls back to local /uploads URL in dev). */
export async function presignGet(key: string, expiresIn = 900): Promise<string> {
  if (!usingS3()) return publicUrl(key);
  const { GetObjectCommand } = await import('@aws-sdk/client-s3');
  const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
  return getSignedUrl(
    await s3(),
    new GetObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key }),
    { expiresIn },
  );
}

export const invitePrefix = (inviteId: string) => `invites/${inviteId.replace(/[^A-Za-z0-9_-]/g, '')}/`;

export const customerInvitePrefix = (customerId: string | number | null | undefined, inviteUid: string) => {
  const cust = customerId ? String(customerId).replace(/[^A-Za-z0-9_-]/g, '') : 'guest';
  const inv = inviteUid.replace(/[^A-Za-z0-9_-]/g, '');
  return `customers/${cust}/invitations/${inv}/`;
};

export async function deleteObject(key: string): Promise<void> {
  if (usingS3()) {
    const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
    await (await s3()).send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key }));
  } else {
    await fs.rm(path.join(LOCAL_DIR, key), { force: true });
  }
}

/** Recursively deletes all objects under a dedicated invite prefix (invites/... or customers/.../invitations/...). */
export async function deletePrefix(prefix: string): Promise<number> {
  if (!prefix || (!prefix.startsWith('invites/') && !prefix.startsWith('customers/')) || prefix.includes('..')) return 0;
  if (usingS3()) {
    const { ListObjectsV2Command, DeleteObjectsCommand } = await import('@aws-sdk/client-s3');
    const client = await s3();
    let token: string | undefined;
    let deleted = 0;
    do {
      const list = await client.send(
        new ListObjectsV2Command({ Bucket: process.env.S3_BUCKET!, Prefix: prefix, ContinuationToken: token }),
      );
      const keys = (list.Contents ?? []).map((o) => ({ Key: o.Key! })).filter((o) => o.Key);
      if (keys.length) {
        await client.send(new DeleteObjectsCommand({ Bucket: process.env.S3_BUCKET!, Delete: { Objects: keys } }));
        deleted += keys.length;
      }
      token = list.IsTruncated ? list.NextContinuationToken : undefined;
    } while (token);
    return deleted;
  }
  const dir = path.resolve(LOCAL_DIR, prefix);
  if (!dir.startsWith(LOCAL_DIR + path.sep)) return 0;
  await fs.rm(dir, { recursive: true, force: true });
  return 1;
}

/** Deletes a stored image with its resized copy. */
export async function deleteImageByUrl(url: string): Promise<void> {
  const key = keyFromUrl(url);
  if (!key) return;
  await deleteObject(key);
  if (key.endsWith('-1600.webp')) await deleteObject(key.replace('-1600.webp', '-800.webp'));
}

export async function readLocal(key: string): Promise<Buffer | null> {
  const file = path.resolve(LOCAL_DIR, key);
  if (!file.startsWith(LOCAL_DIR + path.sep)) return null; // blocks ../ tricks
  try {
    return await fs.readFile(file);
  } catch {
    return null;
  }
}
