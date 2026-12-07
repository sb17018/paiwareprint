import { randomUUID } from 'crypto';
import { mkdir, readFile, readdir, writeFile } from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';

export const runtime = 'nodejs';

type PlateKey = 'cyan' | 'magenta' | 'yellow' | 'black';
type DotShape = 'round' | 'ellipse' | 'line';
type DisplayMode = 'color' | 'grayscale';

interface RipSettings {
  printWidthInches: number;
  outputDpi: number;
  screenFrequencyLpi: number;
  dotShape: DotShape;
  totalInkLimitPercent: number;
  angles: Record<PlateKey, number>;
}

const plateDefinitions: {
  key: PlateKey;
  suffix: string;
  tint: { r: number; g: number; b: number };
}[] = [
  { key: 'cyan', suffix: 'C', tint: { r: 0, g: 174, b: 239 } },
  { key: 'magenta', suffix: 'M', tint: { r: 236, g: 0, b: 140 } },
  { key: 'yellow', suffix: 'Y', tint: { r: 255, g: 242, b: 0 } },
  { key: 'black', suffix: 'K', tint: { r: 35, g: 31, b: 32 } },
];

const maxInputSize = 30 * 1024 * 1024;
const maxOutputPixels = 20_000_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseRipSettings(value: FormDataEntryValue | null): RipSettings | null {
  if (typeof value !== 'string') return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || !isRecord(parsed.angles)) return null;

  const { printWidthInches, outputDpi, screenFrequencyLpi, dotShape, totalInkLimitPercent } =
    parsed;
  const angles = parsed.angles;
  const validNumber = (number: unknown, min: number, max: number): number is number =>
    typeof number === 'number' && Number.isFinite(number) && number >= min && number <= max;

  if (
    !validNumber(printWidthInches, 1, 24) ||
    !validNumber(outputDpi, 72, 1200) ||
    !validNumber(screenFrequencyLpi, 10, 150) ||
    !validNumber(totalInkLimitPercent, 100, 400) ||
    (dotShape !== 'round' && dotShape !== 'ellipse' && dotShape !== 'line')
  ) {
    return null;
  }

  const keys: PlateKey[] = ['cyan', 'magenta', 'yellow', 'black'];
  const parsedAngles = {} as Record<PlateKey, number>;
  for (const key of keys) {
    if (!validNumber(angles[key], 0, 180)) return null;
    parsedAngles[key] = angles[key];
  }

  return {
    printWidthInches,
    outputDpi,
    screenFrequencyLpi,
    dotShape,
    totalInkLimitPercent,
    angles: parsedAngles,
  };
}

function getScreenThreshold(
  x: number,
  y: number,
  period: number,
  angleDegrees: number,
  dotShape: DotShape
): number {
  const angle = (angleDegrees * Math.PI) / 180;
  const rotatedX = x * Math.cos(angle) + y * Math.sin(angle);
  const rotatedY = -x * Math.sin(angle) + y * Math.cos(angle);
  const unitX = (((rotatedX / period + 0.5) % 1) + 1) % 1 - 0.5;
  const unitY = (((rotatedY / period + 0.5) % 1) + 1) % 1 - 0.5;

  if (dotShape === 'line') {
    return Math.max(0, Math.min(1, Math.abs(unitX) * 2));
  }

  const xScale = dotShape === 'ellipse' ? 0.8 : 1;
  const distance = (unitX * unitX) / (0.25 * xScale * xScale) +
    (unitY * unitY) / 0.25;
  return Math.max(0, Math.min(1, distance / 2));
}

function isImageFilename(filename: string): boolean {
  return /\.(png|jpe?g|webp|gif|tiff?|bmp|avif)$/i.test(filename);
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const modeValue = formData.get('mode');
    const mode = modeValue === null ? 'rip' : modeValue;
    if (mode !== 'preview' && mode !== 'rip') {
      return NextResponse.json({ error: 'Invalid image processing mode.' }, { status: 400 });
    }

    const settings = parseRipSettings(formData.get('ripSettings'));
    if (!settings) {
      return NextResponse.json({ error: 'Invalid RIP settings.' }, { status: 400 });
    }

    const displayModeValue = formData.get('displayMode');
    if (displayModeValue !== 'color' && displayModeValue !== 'grayscale') {
      return NextResponse.json({ error: 'Invalid plate display mode.' }, { status: 400 });
    }
    const displayMode: DisplayMode = displayModeValue;

    const uploadsDirectory = path.join(process.cwd(), 'public', 'uploads');
    const storedNameValue = formData.get('storedName');
    const fileValue = formData.get('file');
    let originalName: string;
    let buffer: Buffer;

    await mkdir(uploadsDirectory, { recursive: true });

    if (typeof storedNameValue === 'string') {
      if (
        path.basename(storedNameValue) !== storedNameValue ||
        !isImageFilename(storedNameValue)
      ) {
        return NextResponse.json({ error: 'Invalid stored image.' }, { status: 400 });
      }

      const existingFiles = await readdir(uploadsDirectory);
      if (!existingFiles.includes(storedNameValue)) {
        return NextResponse.json({ error: 'Stored image was not found.' }, { status: 404 });
      }
      originalName = storedNameValue;
      buffer = await readFile(path.join(uploadsDirectory, originalName));
    } else {
      if (!(fileValue instanceof File)) {
        return NextResponse.json({ error: 'No image file received.' }, { status: 400 });
      }
      if (fileValue.size === 0 || fileValue.size > maxInputSize) {
        return NextResponse.json(
          { error: 'Image must be non-empty and no larger than 30 MB.' },
          { status: 400 }
        );
      }

      buffer = Buffer.from(await fileValue.arrayBuffer());
      const safeName = path
        .basename(fileValue.name)
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .replace(/^\.+/, '');
      if (!safeName || !isImageFilename(safeName)) {
        return NextResponse.json({ error: 'Unsupported image filename.' }, { status: 400 });
      }

      originalName = `${randomUUID()}-${safeName}`;
      await writeFile(path.join(uploadsDirectory, originalName), buffer, { flag: 'wx' });
    }

    const profileValue = formData.get('profile');
    let profilePath: string | null = null;
    if (profileValue !== null) {
      if (
        typeof profileValue !== 'string' ||
        path.basename(profileValue) !== profileValue ||
        !/\.(icc|icm)$/i.test(profileValue)
      ) {
        return NextResponse.json({ error: 'Invalid ICC profile.' }, { status: 400 });
      }

      const profilesDirectory = path.join(process.cwd(), 'public', 'profiles');
      const profileFiles = await readdir(profilesDirectory);
      if (!profileFiles.includes(profileValue)) {
        return NextResponse.json({ error: 'Selected ICC profile was not found.' }, { status: 400 });
      }
      profilePath = path.join(profilesDirectory, profileValue);
    }

    const metadata = await sharp(buffer).metadata();
    if (!metadata.width || !metadata.height) {
      return NextResponse.json({ error: 'Could not read the image dimensions.' }, { status: 400 });
    }

    const isRotated = metadata.orientation !== undefined &&
      metadata.orientation >= 5 &&
      metadata.orientation <= 8;
    const sourceWidth = isRotated ? metadata.height : metadata.width;
    const sourceHeight = isRotated ? metadata.width : metadata.height;
    const width = Math.round(settings.printWidthInches * settings.outputDpi);
    const height = Math.max(1, Math.round(width * (sourceHeight / sourceWidth)));
    if (width * height > maxOutputPixels) {
      return NextResponse.json(
        { error: 'Requested output is too large. Reduce the print width or DPI.' },
        { status: 400 }
      );
    }

    let imagePipeline = sharp(buffer).rotate().resize(width, height, { fit: 'fill' });
    imagePipeline = profilePath
      ? imagePipeline.withIccProfile(profilePath)
      : imagePipeline.toColourspace('cmyk');
    const { data, info } = await imagePipeline.raw().toBuffer({ resolveWithObject: true });
    if (info.channels < 4) {
      throw new Error('The image conversion did not produce four CMYK channels.');
    }

    const pixelCount = info.width * info.height;
    const channelData = new Uint8Array(pixelCount * 4);
    const inkLimit = settings.totalInkLimitPercent / 100;
    for (let pixel = 0; pixel < pixelCount; pixel++) {
      const sourceIndex = pixel * info.channels;
      const targetIndex = pixel * 4;
      const c = data[sourceIndex] / 255;
      const m = data[sourceIndex + 1] / 255;
      const y = data[sourceIndex + 2] / 255;
      const k = data[sourceIndex + 3] / 255;
      const totalInk = c + m + y + k;
      const scale = totalInk > inkLimit ? inkLimit / totalInk : 1;
      channelData[targetIndex] = Math.round(c * scale * 255);
      channelData[targetIndex + 1] = Math.round(m * scale * 255);
      channelData[targetIndex + 2] = Math.round(y * scale * 255);
      channelData[targetIndex + 3] = Math.round(k * scale * 255);
    }

    const separationDirectory = path.join(uploadsDirectory, 'separations');
    await mkdir(separationDirectory, { recursive: true });
    const jobId = randomUUID();

    if (mode === 'preview') {
      const previewUrls: Partial<Record<PlateKey, string>> = {};
      for (const [channelIndex, plate] of plateDefinitions.entries()) {
        const preview = Buffer.alloc(pixelCount * 3);
        for (let pixel = 0; pixel < pixelCount; pixel++) {
          const ink = channelData[pixel * 4 + channelIndex] / 255;
          const index = pixel * 3;
          if (displayMode === 'grayscale') {
            const value = Math.round(255 - ink * 255);
            preview[index] = value;
            preview[index + 1] = value;
            preview[index + 2] = value;
          } else {
            preview[index] = Math.round(255 - ink * (255 - plate.tint.r));
            preview[index + 1] = Math.round(255 - ink * (255 - plate.tint.g));
            preview[index + 2] = Math.round(255 - ink * (255 - plate.tint.b));
          }
        }

        const filename = `${jobId}-pre-${plate.suffix}.png`;
        await sharp(preview, {
          raw: { width: info.width, height: info.height, channels: 3 },
        })
          .withMetadata({ density: settings.outputDpi })
          .png()
          .toFile(path.join(separationDirectory, filename));
        previewUrls[plate.key] = `/uploads/separations/${filename}`;
      }

      return NextResponse.json({
        message: 'Pre-RIP separations ready.',
        originalName,
        previewPlates: {
          cyan: previewUrls.cyan,
          magenta: previewUrls.magenta,
          yellow: previewUrls.yellow,
          black: previewUrls.black,
        },
      });
    }

    const plateUrls: Partial<Record<PlateKey, string>> = {};
    const compositeLayers: Buffer[] = [];

    for (const [channelIndex, plate] of plateDefinitions.entries()) {
      const preview = Buffer.alloc(pixelCount * 3);
      const compositeLayer = Buffer.alloc(pixelCount * 3);
      const period = settings.outputDpi / settings.screenFrequencyLpi;
      const tint = plate.tint;

      for (let pixel = 0; pixel < pixelCount; pixel++) {
        const x = pixel % info.width;
        const y = Math.floor(pixel / info.width);
        const ink = channelData[pixel * 4 + channelIndex] / 255;
        const threshold = getScreenThreshold(
          x,
          y,
          period,
          settings.angles[plate.key],
          settings.dotShape
        );
        const isInk = ink >= 1 || (ink > 0 && ink > threshold);
        const index = pixel * 3;

        if (displayMode === 'grayscale') {
          const value = isInk ? 0 : 255;
          preview[index] = value;
          preview[index + 1] = value;
          preview[index + 2] = value;
        } else {
          preview[index] = isInk ? tint.r : 255;
          preview[index + 1] = isInk ? tint.g : 255;
          preview[index + 2] = isInk ? tint.b : 255;
        }

        compositeLayer[index] = isInk ? tint.r : 255;
        compositeLayer[index + 1] = isInk ? tint.g : 255;
        compositeLayer[index + 2] = isInk ? tint.b : 255;
      }

      const plateFilename = `${jobId}-${plate.suffix}.png`;
      const platePath = path.join(separationDirectory, plateFilename);
      await sharp(preview, {
        raw: { width: info.width, height: info.height, channels: 3 },
      })
        .withMetadata({ density: settings.outputDpi })
        .png()
        .toFile(platePath);
      plateUrls[plate.key] = `/uploads/separations/${plateFilename}`;

      const compositeLayerBuffer = await sharp(compositeLayer, {
        raw: { width: info.width, height: info.height, channels: 3 },
      }).png().toBuffer();
      compositeLayers.push(compositeLayerBuffer);
    }

    const compositeFilename = `${jobId}-composite.png`;
    await sharp({
      create: {
        width: info.width,
        height: info.height,
        channels: 3,
        background: '#ffffff',
      },
    })
      .composite(compositeLayers.map((input) => ({ input, blend: 'multiply' as const })))
      .withMetadata({ density: settings.outputDpi })
      .png()
      .toFile(path.join(separationDirectory, compositeFilename));

    return NextResponse.json({
      message: 'RIP completed.',
      originalName,
      plates: {
        composite: `/uploads/separations/${compositeFilename}`,
        cyan: plateUrls.cyan,
        magenta: plateUrls.magenta,
        yellow: plateUrls.yellow,
        black: plateUrls.black,
      },
    });
  } catch (error) {
    console.error('RIP processing error:', error);
    return NextResponse.json(
      { error: 'Failed to process the image for RIP.' },
      { status: 500 }
    );
  }
}
