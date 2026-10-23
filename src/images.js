import multer from 'multer';
import sharp from 'sharp';
import { HttpError } from './validation.js';

export const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 9, fieldSize: 8192 } }).single('image');
export async function imageFields(file) {
  if (!file) return {};
  try {
    const image = sharp(file.buffer, { limitInputPixels: 25000000, animated: false, failOn: 'warning' });
    const meta = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(meta.format) || (meta.pages || 1) > 1) throw new Error('Unsupported image');
    // Decode and re-encode actual pixels, remove metadata, and avoid trusting extensions/MIME.
    const buffer = await image.rotate().resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
    return { image: buffer, hasImage: true, imageContentType: 'image/jpeg', imageBytes: buffer.length };
  } catch { throw new HttpError(400, 'Upload a valid JPEG, PNG, or WebP image, up to 2 MB and 25 megapixels.'); }
}
