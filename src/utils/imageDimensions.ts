import fs from 'node:fs';
import path from 'node:path';

export interface ImageDimensions {
  width: number;
  height: number;
}

const DEFAULT_DIMENSIONS: ImageDimensions = { width: 1200, height: 800 };
const dimensionCache = new Map<string, ImageDimensions>();

function parseBufferDimensions(buf: Buffer): ImageDimensions | null {
  // PNG
  if (
    buf.length >= 24 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    if (width > 0 && height > 0) return { width, height };
  }

  // GIF
  if (buf.length >= 10 && buf.subarray(0, 3).toString('ascii') === 'GIF') {
    const width = buf.readUInt16LE(6);
    const height = buf.readUInt16LE(8);
    if (width > 0 && height > 0) return { width, height };
  }

  // WebP
  if (
    buf.length >= 30 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    const chunk = buf.subarray(12, 16).toString('ascii');
    if (chunk === 'VP8 ' && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
      const width = buf.readUInt16LE(26) & 0x3fff;
      const height = buf.readUInt16LE(28) & 0x3fff;
      if (width > 0 && height > 0) return { width, height };
    } else if (chunk === 'VP8L' && buf[20] === 0x2f) {
      const bits = buf.readUInt32LE(21);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >> 14) & 0x3fff) + 1;
      if (width > 0 && height > 0) return { width, height };
    } else if (chunk === 'VP8X') {
      const width = 1 + buf.readUIntLE(24, 3);
      const height = 1 + buf.readUIntLE(27, 3);
      if (width > 0 && height > 0) return { width, height };
    }
  }

  // JPEG (SOF0..SOF15 except DHT/JPG/DAC)
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 4 < buf.length) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      while (i < buf.length && buf[i] === 0xff) i++;
      if (i >= buf.length) break;
      const marker = buf[i++];
      if (
        marker === 0xd8 ||
        marker === 0xd9 ||
        (marker >= 0xd0 && marker <= 0xd7) ||
        marker === 0x01
      ) {
        continue;
      }
      if (i + 1 >= buf.length) break;
      const segLen = buf.readUInt16BE(i);
      if (segLen < 2) break;
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        if (i + 6 < buf.length) {
          const height = buf.readUInt16BE(i + 3);
          const width = buf.readUInt16BE(i + 5);
          if (width > 0 && height > 0) return { width, height };
        }
      }
      i += segLen;
    }
  }

  return null;
}

export function getImageDimensions(
  src?: string,
  fallback: ImageDimensions = DEFAULT_DIMENSIONS
): ImageDimensions {
  if (!src || /^https?:\/\//i.test(src)) {
    return fallback;
  }

  const normalized = decodeURIComponent(src.split('?')[0]).replace(/^\/+/, '');
  const cached = dimensionCache.get(normalized);
  if (cached) return cached;

  try {
    const filePath = path.resolve(process.cwd(), 'public', normalized);
    if (fs.existsSync(filePath)) {
      const buf = fs.readFileSync(filePath);
      const parsed = parseBufferDimensions(buf);
      if (parsed) {
        dimensionCache.set(normalized, parsed);
        return parsed;
      }
    }
  } catch {
    // Fall back safely if asset cannot be read
  }

  dimensionCache.set(normalized, fallback);
  return fallback;
}
