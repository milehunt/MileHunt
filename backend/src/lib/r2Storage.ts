import crypto from 'node:crypto';
import path from 'node:path';
import { AppError } from '../middleware/errorHandler.js';

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  privateBucket: string;
  publicBucket: string;
  publicUrl: string;
}

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim() &&
      (process.env.R2_PRIVATE_BUCKET?.trim() ||
        process.env.R2_BUCKET?.trim())
  );
}

export function getR2Config(): R2Config {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || '';
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || '';
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || '';
  const defaultBucket = process.env.R2_BUCKET?.trim() || '';
  const privateBucket =
    process.env.R2_PRIVATE_BUCKET?.trim() || defaultBucket;
  const publicBucket =
    process.env.R2_PUBLIC_BUCKET?.trim() || privateBucket;
  const publicUrl = (process.env.R2_PUBLIC_URL?.trim() || '').replace(
    /\/+$/,
    ''
  );

  if (!accountId || !accessKeyId || !secretAccessKey || !privateBucket) {
    throw new AppError(
      503,
      'STORAGE_UNAVAILABLE',
      'Cloudflare R2 storage is not configured.'
    );
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    privateBucket,
    publicBucket,
    publicUrl,
  };
}

export function getPrivateBucket(): string {
  return getR2Config().privateBucket;
}

export function getPublicBucket(): string {
  return getR2Config().publicBucket;
}

function sha256Hex(data: string | Uint8Array): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeKeyPath(key: string): string {
  return key
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeRfc3986(segment))
    .join('/');
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

function signR2Request(params: {
  method: 'GET' | 'PUT' | 'DELETE';
  bucket: string;
  key: string;
  payloadHash: string;
  contentType?: string;
  cacheControl?: string;
}): { url: string; headers: Record<string, string> } {
  const config = getR2Config();
  const host = `${config.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${encodeRfc3986(params.bucket)}/${encodeKeyPath(params.key)}`;
  const url = `https://${host}${canonicalUri}`;
  const region = 'auto';
  const service = 's3';
  const { amzDate, dateStamp } = formatAmzDate(new Date());

  const headerMap: Record<string, string> = {
    host,
    'x-amz-content-sha256': params.payloadHash,
    'x-amz-date': amzDate,
  };
  if (params.contentType) {
    headerMap['content-type'] = params.contentType;
  }
  if (params.cacheControl) {
    headerMap['cache-control'] = params.cacheControl;
  }

  const sortedHeaderKeys = Object.keys(headerMap).sort();
  const canonicalHeaders = sortedHeaderKeys
    .map((k) => `${k}:${headerMap[k]}\n`)
    .join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const canonicalRequest = [
    params.method,
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    params.payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto
    .createHmac('sha256', kSigning)
    .update(stringToSign)
    .digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const headers: Record<string, string> = {
    Authorization: authorization,
    'x-amz-content-sha256': params.payloadHash,
    'x-amz-date': amzDate,
  };
  if (params.contentType) {
    headers['Content-Type'] = params.contentType;
  }
  if (params.cacheControl) {
    headers['Cache-Control'] = params.cacheControl;
  }

  return { url, headers };
}

function sanitizeSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function normalizeExt(ext: string): string {
  return ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
}

export function buildAvatarObjectKey(userId: string, ext: string): string {
  return `avatars/${sanitizeSegment(userId)}/${crypto.randomUUID()}${normalizeExt(ext)}`;
}

export function buildResumeObjectKey(userId: string, ext = '.pdf'): string {
  return `resumes/${sanitizeSegment(userId)}/${crypto.randomUUID()}${normalizeExt(ext)}`;
}

export function buildCompanyLogoObjectKey(ext: string): string {
  return `company-logos/${crypto.randomUUID()}${normalizeExt(ext)}`;
}

export function getPublicObjectUrl(key: string): string | null {
  const config = getR2Config();
  if (!config.publicUrl) return null;
  return `${config.publicUrl}/${encodeKeyPath(key)}`;
}

export async function putObjectInR2(params: {
  bucket: string;
  key: string;
  buffer: Buffer;
  contentType: string;
  cacheControl?: string;
}): Promise<void> {
  const body = new Uint8Array(params.buffer);
  const { url, headers } = signR2Request({
    method: 'PUT',
    bucket: params.bucket,
    key: params.key,
    payloadHash: sha256Hex(body),
    contentType: params.contentType,
    cacheControl: params.cacheControl,
  });

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'PUT',
      headers,
      body,
    });
  } catch (err) {
    console.error('Cloudflare R2 upload network error:', err);
    throw new AppError(
      502,
      'STORAGE_UPLOAD_FAILED',
      'Could not reach file storage. Please try again.'
    );
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    console.error(
      `Cloudflare R2 upload failed (${params.bucket}/${params.key}):`,
      response.status,
      text
    );
    throw new AppError(
      502,
      'STORAGE_UPLOAD_FAILED',
      'File upload failed. Please try again.'
    );
  }
}

export async function getObjectFromR2(
  bucket: string,
  key: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!isR2Configured()) return null;
  const { url, headers } = signR2Request({
    method: 'GET',
    bucket,
    key,
    payloadHash: sha256Hex(''),
  });

  let response: Response;
  try {
    response = await fetch(url, { method: 'GET', headers });
  } catch (err) {
    console.error('Cloudflare R2 download network error:', err);
    return null;
  }

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    console.error(
      `Cloudflare R2 download failed (${bucket}/${key}):`,
      response.status,
      text
    );
    return null;
  }

  const arrayBuffer = await response.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType: response.headers.get('content-type') || getFallbackMime(key),
  };
}

export async function deleteObjectFromR2(
  bucket: string,
  key: string | null | undefined
): Promise<void> {
  const cleanKey = (key ?? '').trim();
  if (!cleanKey || !isR2Configured()) return;

  const { url, headers } = signR2Request({
    method: 'DELETE',
    bucket,
    key: cleanKey,
    payloadHash: sha256Hex(''),
  });

  try {
    const response = await fetch(url, { method: 'DELETE', headers });
    if (!response.ok && response.status !== 404 && response.status !== 204) {
      const text = await response.text().catch(() => '');
      console.error(
        `Cloudflare R2 delete failed (${bucket}/${cleanKey}):`,
        response.status,
        text
      );
    }
  } catch (err) {
    console.error(`Cloudflare R2 delete error (${bucket}/${cleanKey}):`, err);
  }
}

export async function deleteObjectsFromR2(
  bucket: string,
  keys: Array<string | null | undefined>
): Promise<void> {
  const uniqueKeys = Array.from(
    new Set(keys.map((k) => (k ?? '').trim()).filter(Boolean))
  );
  if (uniqueKeys.length === 0 || !isR2Configured()) return;
  await Promise.all(uniqueKeys.map((key) => deleteObjectFromR2(bucket, key)));
}

export function extractR2KeyFromPublicUrl(
  url: string | null | undefined
): string | null {
  if (!url || !isR2Configured()) return null;
  try {
    const config = getR2Config();
    if (!config.publicUrl) return null;
    const base = new URL(config.publicUrl);
    const parsed = new URL(url);
    if (parsed.origin !== base.origin) return null;
    const basePath = base.pathname.replace(/\/+$/, '');
    if (basePath && !parsed.pathname.startsWith(`${basePath}/`)) return null;
    const relative = parsed.pathname.slice(basePath.length).replace(/^\/+/, '');
    return relative ? decodeURIComponent(relative) : null;
  } catch {
    return null;
  }
}

export function extractR2AvatarKeyFromUrl(
  url: string | null | undefined
): string | null {
  if (!url) return null;
  const fromPublic = extractR2KeyFromPublicUrl(url);
  if (fromPublic && fromPublic.startsWith('avatars/')) return fromPublic;

  // Backend proxy fallback format: /api/profile/avatar-file/{userId}/{filename}
  const match = url.match(/^\/api\/profile\/avatar-file\/([^/?#]+)\/([^/?#]+)$/);
  if (match) {
    return `avatars/${decodeURIComponent(match[1])}/${decodeURIComponent(match[2])}`;
  }
  return null;
}

export function extractR2CompanyLogoKeyFromUrl(
  url: string | null | undefined
): string | null {
  if (!url) return null;
  const fromPublic = extractR2KeyFromPublicUrl(url);
  if (fromPublic && fromPublic.startsWith('company-logos/')) return fromPublic;

  // Backend proxy fallback format: /api/jobs/company-logo/r2/{filename}
  const match = url.match(/^\/api\/jobs\/company-logo\/r2\/([^/?#]+)$/);
  if (match) {
    return `company-logos/${decodeURIComponent(match[1])}`;
  }
  return null;
}

export async function uploadAvatarToR2(params: {
  userId: string;
  buffer: Buffer;
  ext: string;
  contentType: string;
}): Promise<{ key: string; url: string }> {
  const key = buildAvatarObjectKey(params.userId, params.ext);
  await putObjectInR2({
    bucket: getPublicBucket(),
    key,
    buffer: params.buffer,
    contentType: params.contentType,
    cacheControl: 'public, max-age=31536000, immutable',
  });
  const publicUrl = getPublicObjectUrl(key);
  const filename = path.posix.basename(key);
  return {
    key,
    url: publicUrl ?? `/api/profile/avatar-file/${sanitizeSegment(params.userId)}/${filename}`,
  };
}

export async function deleteAvatarFromR2ByUrl(
  url: string | null | undefined
): Promise<void> {
  const key = extractR2AvatarKeyFromUrl(url);
  if (!key) return;
  await deleteObjectFromR2(getPublicBucket(), key);
}

export async function uploadResumeToR2(params: {
  userId: string;
  buffer: Buffer;
  ext: string;
  contentType: string;
}): Promise<{ key: string }> {
  const key = buildResumeObjectKey(params.userId, params.ext);
  await putObjectInR2({
    bucket: getPrivateBucket(),
    key,
    buffer: params.buffer,
    contentType: params.contentType,
  });
  return { key };
}

export async function uploadCompanyLogoToR2(params: {
  buffer: Buffer;
  ext: string;
  contentType: string;
}): Promise<{ key: string; url: string }> {
  const key = buildCompanyLogoObjectKey(params.ext);
  await putObjectInR2({
    bucket: getPublicBucket(),
    key,
    buffer: params.buffer,
    contentType: params.contentType,
    cacheControl: 'public, max-age=31536000, immutable',
  });
  const publicUrl = getPublicObjectUrl(key);
  const filename = path.posix.basename(key);
  return {
    key,
    url: publicUrl ?? `/api/jobs/company-logo/r2/${filename}`,
  };
}

export async function deleteCompanyLogoFromR2ByUrl(
  url: string | null | undefined
): Promise<void> {
  const key = extractR2CompanyLogoKeyFromUrl(url);
  if (!key) return;
  await deleteObjectFromR2(getPublicBucket(), key);
}

function getFallbackMime(key: string): string {
  const ext = path.extname(key).toLowerCase();
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.docx') {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (ext === '.doc') return 'application/msword';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  return 'application/octet-stream';
}
