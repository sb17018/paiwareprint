import sharp from 'sharp';

export const maxImageSize = 30 * 1024 * 1024;
const targetDpi = 300;
const maxImagePixels = 100_000_000;

export class ImagePreparationError extends Error {}

export interface PreparedImage {
  buffer: Buffer;
  width: number;
  height: number;
  format: string;
}

export async function prepareImageAt300Dpi(input: Buffer): Promise<PreparedImage> {
  let metadata: import('sharp').Metadata;
  try {
    metadata = await sharp(input, { animated: true }).metadata();
  } catch {
    throw new ImagePreparationError('Invalid image file.');
  }

  if (!metadata.width || !metadata.height) {
    throw new ImagePreparationError('Could not read the image dimensions.');
  }

  const pixelCount = metadata.width * metadata.height;
  if (!Number.isSafeInteger(pixelCount) || pixelCount > maxImagePixels) {
    throw new ImagePreparationError('Image dimensions are too large to prepare.');
  }

  let result: { data: Buffer; info: { format: string } };
  try {
    result = await sharp(input, { animated: true })
      .withMetadata({ density: targetDpi })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new ImagePreparationError('Could not prepare the image at 300 DPI.');
  }

  if (result.data.length > maxImageSize) {
    throw new ImagePreparationError('Resampled image is larger than 30 MB.');
  }

  return {
    buffer: result.data,
    width: metadata.width,
    height: metadata.height,
    format: result.info.format,
  };
}
