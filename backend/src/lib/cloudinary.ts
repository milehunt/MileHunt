import crypto from 'node:crypto';
import type { Express } from 'express';
import { AppError } from '../middleware/errorHandler.js';

interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function getCloudinaryConfig(): CloudinaryConfig {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw new AppError(
      503,
      'AVATAR_STORAGE_UNAVAILABLE',
      'Profile photo storage is not configured. Please try again later.'
    );
  }
  return {
    cloudName: CLOUDINARY_CLOUD_NAME,
    apiKey: CLOUDINARY_API_KEY,
    apiSecret: CLOUDINARY_API_SECRET,
    folder: process.env.CLOUDINARY_FOLDER || 'milehunt/avatars',
  };
}

function signature(params: Record<string, string>, apiSecret: string): string {
  const canonical = Object.entries(params)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
  return crypto.createHash('sha1').update(`${canonical}${apiSecret}`).digest('hex');
}

export async function uploadAvatarToCloudinary(
  file: Express.Multer.File
): Promise<{ secureUrl: string; publicId: string }> {
  const config = getCloudinaryConfig();
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signedParams = { folder: config.folder, timestamp };
  const form = new FormData();
  form.set('file', new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), file.originalname);
  form.set('api_key', config.apiKey);
  form.set('timestamp', timestamp);
  form.set('folder', config.folder);
  form.set('signature', signature(signedParams, config.apiSecret));

  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/upload`,
      { method: 'POST', body: form }
    );
  } catch {
    throw new AppError(502, 'AVATAR_UPLOAD_FAILED', 'Could not reach photo storage. Please try again.');
  }

  const result = (await response.json().catch(() => null)) as
    | { secure_url?: string; public_id?: string; error?: { message?: string } }
    | null;
  if (!response.ok || !result?.secure_url || !result.public_id) {
    console.error('Cloudinary avatar upload failed:', result?.error?.message ?? response.status);
    throw new AppError(502, 'AVATAR_UPLOAD_FAILED', 'Photo upload failed. Please try again.');
  }
  return { secureUrl: result.secure_url, publicId: result.public_id };
}

function publicIdFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'res.cloudinary.com') return null;
    const marker = '/image/upload/';
    const index = parsed.pathname.indexOf(marker);
    if (index < 0) return null;
    const parts = parsed.pathname.slice(index + marker.length).split('/');
    if (/^v\d+$/.test(parts[0] ?? '')) parts.shift();
    const last = parts.pop();
    if (!last) return null;
    parts.push(last.replace(/\.[^.]+$/, ''));
    return decodeURIComponent(parts.join('/'));
  } catch {
    return null;
  }
}

export async function deleteAvatarFromCloudinary(url: string | null | undefined): Promise<void> {
  const publicId = url ? publicIdFromUrl(url) : null;
  if (!publicId) return;
  let config: CloudinaryConfig;
  try {
    config = getCloudinaryConfig();
  } catch {
    return;
  }
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const form = new FormData();
  form.set('public_id', publicId);
  form.set('api_key', config.apiKey);
  form.set('timestamp', timestamp);
  form.set('signature', signature({ public_id: publicId, timestamp }, config.apiSecret));
  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/destroy`,
      { method: 'POST', body: form }
    );
    if (!response.ok) console.error('Cloudinary avatar deletion failed:', response.status);
  } catch (err) {
    console.error('Cloudinary avatar deletion failed:', err);
  }
}
