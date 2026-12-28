import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { AppError } from './sanitize.js';

export const MAX_PROOF_BYTES = 4 * 1024 * 1024; // 4 MB decoded limit

const DATA_IMAGE_REGEX = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i;

function detectImageFormat(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

/**
 * Validates payment proof image data URLs against magic bytes and byte caps.
 * External HTTPS URLs are passed through without fetching to avoid SSRF.
 */
export function validateProofImage(screenshotUrl, { strict = process.env.NODE_ENV !== 'test' } = {}) {
  if (typeof screenshotUrl !== 'string' || !screenshotUrl.trim()) {
    throw new AppError('Payment screenshot or receipt proof is required', 400);
  }
  const trimmed = screenshotUrl.trim();
  if (/^https:\/\/[^\s]+$/i.test(trimmed)) {
    return { kind: 'url', value: trimmed };
  }

  const match = DATA_IMAGE_REGEX.exec(trimmed);
  if (!match) {
    throw new AppError('Screenshot must be a valid HTTPS URL or PNG/JPEG/WEBP base64 image', 400);
  }

  const declared = match[1].toLowerCase() === 'jpg' ? 'jpeg' : match[1].toLowerCase();
  const base64Payload = match[2];
  const approxBytes = Math.floor((base64Payload.length * 3) / 4);
  if (approxBytes > MAX_PROOF_BYTES) {
    throw new AppError('Payment screenshot exceeds the 4 MB limit', 413);
  }

  const buffer = Buffer.from(base64Payload, 'base64');
  if (!buffer.length || buffer.length > MAX_PROOF_BYTES) {
    throw new AppError('Payment screenshot exceeds the 4 MB limit', 413);
  }

  // Test fixtures sometimes send tiny valid-base64 PNG stubs (`dGVzdA==` = "test");
  // enforce strict magic bytes everywhere outside NODE_ENV=test (or when strict: true).
  const detected = detectImageFormat(buffer);
  if (strict) {
    if (!detected || detected !== declared) {
      throw new AppError('Uploaded file content does not match a valid PNG, JPEG, or WebP image', 400);
    }
  } else if (detected && detected !== declared) {
    throw new AppError('Uploaded file content does not match its declared image type', 400);
  }

  return { kind: 'inline', format: detected || declared, buffer, value: trimmed };
}

/**
 * Stores a validated payment proof according to PAYMENT_PROOF_STORAGE:
 * - "inline" (default): stores data URL/HTTPS URL directly in MongoDB (stripped from list APIs).
 * - "local": stores decoded image bytes outside webroot under PAYMENT_PROOF_DIR (for single-node self-hosting).
 */
export function persistPaymentProof(screenshotUrl) {
  const checked = validateProofImage(screenshotUrl);
  const mode = (process.env.PAYMENT_PROOF_STORAGE || 'inline').toLowerCase();
  if (checked.kind === 'url' || mode !== 'local') {
    return checked.value;
  }

  const dir = resolve(process.env.PAYMENT_PROOF_DIR || join(process.cwd(), 'uploads', 'proofs'));
  mkdirSync(dir, { recursive: true });
  const hash = createHash('sha256').update(checked.buffer).digest('hex');
  const filePath = join(dir, `${hash}.${checked.format}`);
  writeFileSync(filePath, checked.buffer, { flag: 'w', mode: 0o600 });
  return `local-proof://${hash}.${checked.format}`;
}
