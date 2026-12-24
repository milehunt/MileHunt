import crypto from 'node:crypto';
import path from 'node:path';
import { AppError } from '../middleware/errorHandler.js';

export interface SupabaseStorageConfig {
  url: string;
  serviceRoleKey: string;
  avatarBucket: string;
  resumeBucket: string;
}

export const DEFAULT_AVATAR_BUCKET = 'Aavtar';
export const DEFAULT_RESUME_BUCKET = 'resumes';

export function getAvatarBucket(): string {
  return process.env.SUPABASE_AVATAR_BUCKET?.trim() || DEFAULT_AVATAR_BUCKET;
}

export function getResumeBucket(): string {
  return process.env.SUPABASE_RESUME_BUCKET?.trim() || DEFAULT_RESUME_BUCKET;
}

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

function getSupabaseStorageConfig(): SupabaseStorageConfig {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) {
    throw new AppError(
      503,
      'STORAGE_UNAVAILABLE',
      'Supabase Storage is not configured. Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }
  return {
    url,
    serviceRoleKey,
    avatarBucket: getAvatarBucket(),
    resumeBucket: getResumeBucket(),
  };
}

function encodeObjectPath(objectPath: string): string {
  return objectPath
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function authHeaders(serviceRoleKey: string): Record<string, string> {
  // New opaque secret keys (`sb_secret_...`) should only be sent via `apikey`.
  // Legacy JWT `service_role` keys (`eyJ...`) use both `apikey` and `Authorization: Bearer`.
  if (serviceRoleKey.startsWith('sb_secret_')) {
    return { apikey: serviceRoleKey };
  }
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
  };
}

export function buildAvatarObjectPath(userId: string, ext: string): string {
  const safeExt = ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${safeUserId}/${crypto.randomUUID()}${safeExt}`;
}

export function buildResumeObjectPath(userId: string, ext = '.pdf'): string {
  const safeExt = ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${safeUserId}/${crypto.randomUUID()}${safeExt}`;
}

export function getPublicObjectUrl(bucket: string, objectPath: string): string {
  const config = getSupabaseStorageConfig();
  return `${config.url}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodeObjectPath(objectPath)}`;
}

export async function uploadObjectToSupabase(params: {
  bucket: string;
  objectPath: string;
  buffer: Buffer;
  contentType: string;
  upsert?: boolean;
}): Promise<{ objectPath: string; publicUrl: string }> {
  const config = getSupabaseStorageConfig();
  const endpoint = `${config.url}/storage/v1/object/${encodeURIComponent(params.bucket)}/${encodeObjectPath(params.objectPath)}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        ...authHeaders(config.serviceRoleKey),
        'Content-Type': params.contentType,
        'x-upsert': params.upsert ? 'true' : 'false',
      },
      body: new Uint8Array(params.buffer),
    });
  } catch (err) {
    console.error('Supabase Storage upload network error:', err);
    throw new AppError(
      502,
      'STORAGE_UPLOAD_FAILED',
      'Could not reach file storage. Please try again.'
    );
  }

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    console.error(
      `Supabase Storage upload failed (${params.bucket}/${params.objectPath}):`,
      response.status,
      bodyText
    );
    throw new AppError(
      502,
      'STORAGE_UPLOAD_FAILED',
      'File upload failed. Please try again.'
    );
  }

  return {
    objectPath: params.objectPath,
    publicUrl: getPublicObjectUrl(params.bucket, params.objectPath),
  };
}

export async function downloadObjectFromSupabase(
  bucket: string,
  objectPath: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!isSupabaseStorageConfigured()) return null;
  const config = getSupabaseStorageConfig();
  const endpoint = `${config.url}/storage/v1/object/authenticated/${encodeURIComponent(bucket)}/${encodeObjectPath(objectPath)}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'GET',
      headers: authHeaders(config.serviceRoleKey),
    });
  } catch (err) {
    console.error('Supabase Storage download network error:', err);
    return null;
  }

  if (response.status === 404 || response.status === 400) {
    return null;
  }

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    console.error(
      `Supabase Storage download failed (${bucket}/${objectPath}):`,
      response.status,
      bodyText
    );
    return null;
  }

  const arrayBuffer = await response.arrayBuffer();
  const contentType =
    response.headers.get('content-type') || getFallbackMime(objectPath);
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType,
  };
}

export async function deleteObjectsFromSupabase(
  bucket: string,
  objectPaths: Array<string | null | undefined>
): Promise<void> {
  const prefixes = Array.from(
    new Set(
      objectPaths
        .map((p) => (p ?? '').trim())
        .filter((p) => p.length > 0)
    )
  );
  if (prefixes.length === 0 || !isSupabaseStorageConfigured()) return;

  const config = getSupabaseStorageConfig();
  const endpoint = `${config.url}/storage/v1/object/${encodeURIComponent(bucket)}`;

  try {
    const response = await fetch(endpoint, {
      method: 'DELETE',
      headers: {
        ...authHeaders(config.serviceRoleKey),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prefixes }),
    });
    if (!response.ok && response.status !== 404) {
      const bodyText = await response.text().catch(() => '');
      console.error(
        `Supabase Storage delete failed (${bucket}):`,
        response.status,
        bodyText
      );
    }
  } catch (err) {
    console.error(`Supabase Storage delete error (${bucket}):`, err);
  }
}

export async function deleteObjectFromSupabase(
  bucket: string,
  objectPath: string | null | undefined
): Promise<void> {
  if (!objectPath) return;
  await deleteObjectsFromSupabase(bucket, [objectPath]);
}

export function extractSupabaseAvatarObjectPath(
  url: string | null | undefined
): string | null {
  if (!url || !isSupabaseStorageConfigured()) return null;
  try {
    const config = getSupabaseStorageConfig();
    const expectedBase = new URL(config.url);
    const parsed = new URL(url);
    if (parsed.origin !== expectedBase.origin) return null;

    const bucketSegment = encodeURIComponent(config.avatarBucket);
    const marker = `/storage/v1/object/public/${bucketSegment}/`;
    if (parsed.pathname.startsWith(marker)) {
      return decodeURIComponent(parsed.pathname.slice(marker.length));
    }

    const rawMarker = `/storage/v1/object/public/${config.avatarBucket}/`;
    if (parsed.pathname.startsWith(rawMarker)) {
      return decodeURIComponent(parsed.pathname.slice(rawMarker.length));
    }
    return null;
  } catch {
    return null;
  }
}

export async function uploadAvatarToSupabase(params: {
  userId: string;
  buffer: Buffer;
  ext: string;
  contentType: string;
}): Promise<{ objectPath: string; publicUrl: string }> {
  const objectPath = buildAvatarObjectPath(params.userId, params.ext);
  return uploadObjectToSupabase({
    bucket: getAvatarBucket(),
    objectPath,
    buffer: params.buffer,
    contentType: params.contentType,
  });
}

export async function deleteAvatarFromSupabaseByUrl(
  url: string | null | undefined
): Promise<void> {
  const objectPath = extractSupabaseAvatarObjectPath(url);
  if (!objectPath) return;
  await deleteObjectFromSupabase(getAvatarBucket(), objectPath);
}

export async function uploadResumeToSupabase(params: {
  userId: string;
  buffer: Buffer;
  ext: string;
  contentType: string;
}): Promise<{ objectPath: string }> {
  const objectPath = buildResumeObjectPath(params.userId, params.ext);
  await uploadObjectToSupabase({
    bucket: getResumeBucket(),
    objectPath,
    buffer: params.buffer,
    contentType: params.contentType,
  });
  return { objectPath };
}

function getFallbackMime(objectPath: string): string {
  const ext = path.extname(objectPath).toLowerCase();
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
