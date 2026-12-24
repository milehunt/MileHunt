import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB (avatars / legacy fallback)
export const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB (matches Supabase `resumes` bucket limit)

export const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');
export const PHOTOS_DIR = path.join(UPLOAD_ROOT, 'photos');
export const RESUMES_DIR = path.join(UPLOAD_ROOT, 'resumes');

export interface DetectedFileType {
  ext: string;
  mime: string;
}

export function detectImageType(buffer: Buffer): DetectedFileType | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (pngSig.every((byte, idx) => buffer[idx] === byte)) {
    return { ext: '.png', mime: 'image/png' };
  }

  // WebP: "RIFF".... "WEBP"
  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return { ext: '.webp', mime: 'image/webp' };
  }

  return null;
}

export function detectResumeType(buffer: Buffer): DetectedFileType | null {
  if (buffer.length < 8) return null;

  // PDF: "%PDF-"
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { ext: '.pdf', mime: 'application/pdf' };
  }

  // Legacy DOC (OLE2 Compound Document): D0 CF 11 E0 A1 B1 1A E1
  const docSig = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  if (docSig.every((byte, idx) => buffer[idx] === byte)) {
    return { ext: '.doc', mime: 'application/msword' };
  }

  // DOCX (OOXML ZIP container containing [Content_Types].xml and word/)
  if (
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  ) {
    const content = buffer.toString('latin1');
    if (
      content.includes('[Content_Types].xml') &&
      content.includes('word/')
    ) {
      return {
        ext: '.docx',
        mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      };
    }
  }

  return null;
}

export function generateRandomFilename(ext: string): string {
  return `${crypto.randomUUID()}${ext}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function sanitizeDownloadFilename(name: string, fallbackExt: string): string {
  const safeExt = fallbackExt.startsWith('.') ? fallbackExt : `.${fallbackExt}`;
  const rawBase = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_').trim();
  const parsedStem = rawBase.replace(/\.[^.]+$/, '');
  const cleanStem = parsedStem && parsedStem !== '.' && parsedStem !== '..'
    ? parsedStem
    : 'resume';
  const maxStemLen = Math.max(1, 120 - safeExt.length);
  return `${cleanStem.slice(0, maxStemLen)}${safeExt}`;
}

export function resolveSafeFilePath(dir: string, filename: string): string | null {
  const safeBase = path.basename(filename);
  if (safeBase !== filename) return null;
  const resolvedDir = path.resolve(dir);
  const resolvedTarget = path.resolve(resolvedDir, safeBase);
  if (!resolvedTarget.startsWith(`${resolvedDir}${path.sep}`)) {
    return null;
  }
  return resolvedTarget;
}

export async function saveUploadedFile(
  dir: string,
  filename: string,
  buffer: Buffer
): Promise<string> {
  await fs.mkdir(dir, { recursive: true });
  const target = resolveSafeFilePath(dir, filename);
  if (!target) {
    throw new Error('Invalid upload target path');
  }
  await fs.writeFile(target, buffer);
  return target;
}

export async function deleteUploadedFile(
  dir: string,
  filename: string | null | undefined
): Promise<void> {
  if (!filename) return;
  const target = resolveSafeFilePath(dir, filename);
  if (!target) return;
  try {
    await fs.unlink(target);
  } catch (err: unknown) {
    if (
      err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code?: string }).code === 'ENOENT'
    ) {
      return;
    }
    console.error('Failed to delete uploaded file:', err);
  }
}

export const SAFE_PHOTO_FILENAME_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

export function getPhotoMimeFromExt(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}
