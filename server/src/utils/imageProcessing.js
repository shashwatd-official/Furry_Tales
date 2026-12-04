const sharp = require('sharp');

/**
 * Custom error class for image processing failures (sharp errors).
 */
class ImageError extends Error {
  constructor(message = "We couldn't read that image. Please upload a valid JPG, PNG or WebP photo.") {
    super(message);
    this.name = 'ImageError';
  }
}

/**
 * Shared helper to process and re-encode an image buffer to WebP using sharp.
 *
 * Rules:
 * - Auto-rotate from EXIF metadata so the image is always right-way-up.
 * - Resize so the longest side is at most 1600 px (never upscale).
 * - Strip all metadata (EXIF, GPS, ICC profile, etc.).
 * - Output WebP at quality 80.
 * - Enforce limitInputPixels: 40000000 (prevents decompression bomb DoS).
 * - Converts ANY sharp failure into a typed ImageError.
 *
 * @param {Buffer} inputBuffer - raw file buffer
 * @returns {Promise<Buffer>} re-encoded WebP buffer
 * @throws {ImageError} if sharp fails to decode or process the image
 */
async function processImage(inputBuffer) {
  try {
    return await sharp(inputBuffer, { limitInputPixels: 40000000 })
      .rotate()                        // auto-rotate from EXIF
      .resize({
        width: 1600,
        height: 1600,
        fit: 'inside',                 // keep aspect ratio, fit within 1600x1600
        withoutEnlargement: true,      // never upscale
      })
      .webp({ quality: 80 })
      .toBuffer();
  } catch (err) {
    throw new ImageError(`Failed to process image: ${err.message}`);
  }
}

module.exports = {
  ImageError,
  processImage,
  reencodeToWebp: processImage, // backwards-compatible alias
};
