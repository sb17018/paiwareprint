import { createHash } from 'crypto';
import { mkdir, readFile, readdir, unlink, writeFile } from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { isResourceId, listResources, readResource } from './resource-store';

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

const maxOutputPixels = 20_000_000;
export const separationDirectory = path.join(
  process.cwd(),
  'public',
  'uploads',
  'separations'
);

function getSeparationJobId(cacheKey: Record<string, unknown>): string {
  const hash = createHash('sha256')
    .update(JSON.stringify(cacheKey) ?? '')
    .digest('hex')
    .slice(0, 32);
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(
    16,
    20
  )}-${hash.slice(20)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function removePreviousRips(imageId: string, keepId: string): Promise<void> {
  const resources = await listResources<SeparationResource>('separation');
  for (const resource of resources) {
    if (resource.imageId !== imageId || resource.id === keepId || !isResourceId(resource.id)) {
      continue;
    }

    const filenames = [
      `${resource.id}-composite.png`,
      ...plateDefinitions.map(({ suffix }) => `${resource.id}-${suffix}.png`),
      `${resource.id}.json`,
    ];
    for (const filename of filenames) {
      try {
        await unlink(path.join(separationDirectory, filename));
      } catch (error) {
        if (!isRecord(error) || error.code !== 'ENOENT') throw error;
      }
    }
  }
}

function parseRipSettings(value: unknown): RipSettings | null {
  if (!isRecord(value) || !isRecord(value.angles)) return null;

  const { printWidthInches, outputDpi, screenFrequencyLpi, dotShape, totalInkLimitPercent } =
    value;
  const angles = value.angles;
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

export interface SeparationResource {
  id: string;
  imageId: string;
  createdAt: string;
  plates: CmykPlates;
}

interface CmykPlates {
  composite: string;
  cyan: string;
  magenta: string;
  yellow: string;
  black: string;
}

export interface SeparationPreviewResource {
  id: string;
  imageId: string;
  createdAt: string;
  plates: Record<PlateKey, string>;
}

export async function processSeparation(
  request: NextRequest,
  mode: 'preview' | 'rip'
) {
  try {
    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
    }
    if (!isRecord(payload)) {
      return NextResponse.json({ error: 'Invalid separation request.' }, { status: 400 });
    }

    const settings = parseRipSettings(payload.ripSettings);
    if (!settings) {
      return NextResponse.json({ error: 'Invalid RIP settings.' }, { status: 400 });
    }

    const displayModeValue = payload.displayMode;
    if (displayModeValue !== 'color' && displayModeValue !== 'grayscale') {
      return NextResponse.json({ error: 'Invalid plate display mode.' }, { status: 400 });
    }
    const displayMode: DisplayMode = displayModeValue;

    const uploadsDirectory = path.join(process.cwd(), 'public', 'uploads');
    const imageId = payload.imageId;
    if (
      typeof imageId !== 'string' ||
      path.basename(imageId) !== imageId ||
      !isImageFilename(imageId)
    ) {
      return NextResponse.json({ error: 'Invalid image ID.' }, { status: 400 });
    }

    let buffer: Buffer;
    try {
      buffer = await readFile(path.join(uploadsDirectory, imageId));
    } catch (error) {
      if (isRecord(error) && error.code === 'ENOENT') {
        return NextResponse.json({ error: 'Image was not found.' }, { status: 404 });
      }
      throw error;
    }

    const profileValue = payload.profileId;
    let profilePath: string | null = null;
    if (profileValue !== undefined && profileValue !== null && profileValue !== '') {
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

    const profileId = typeof profileValue === 'string' ? profileValue : '';
    const cacheSettings =
      mode === 'preview'
        ? {
            printWidthInches: settings.printWidthInches,
            outputDpi: settings.outputDpi,
            totalInkLimitPercent: settings.totalInkLimitPercent,
          }
        : settings;
    const jobId = getSeparationJobId({
      mode,
      imageId,
      profileId,
      displayMode,
      settings: cacheSettings,
    });

    if (mode === 'preview') {
      const cachedPreview = await readResource<SeparationPreviewResource>(jobId, 'preview');
      if (cachedPreview) return NextResponse.json({ preview: cachedPreview });
    } else {
      const cachedSeparation = await readResource<SeparationResource>(jobId, 'separation');
      if (cachedSeparation) {
        await removePreviousRips(imageId, cachedSeparation.id);
        return NextResponse.json({ separation: cachedSeparation });
      }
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

    await mkdir(separationDirectory, { recursive: true });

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

      const preview: SeparationPreviewResource = {
        id: jobId,
        imageId,
        createdAt: new Date().toISOString(),
        plates: {
          cyan: previewUrls.cyan!,
          magenta: previewUrls.magenta!,
          yellow: previewUrls.yellow!,
          black: previewUrls.black!,
        },
      };
      await writeFile(
        path.join(separationDirectory, `${jobId}-preview.json`),
        JSON.stringify(preview),
        { flag: 'wx' }
      );

      return NextResponse.json(
        { preview },
        {
          status: 201,
          headers: { Location: `/api/separation-previews/${jobId}` },
        }
      );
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

    const separation: SeparationResource = {
      id: jobId,
      imageId,
      createdAt: new Date().toISOString(),
      plates: {
        composite: `/uploads/separations/${compositeFilename}`,
        cyan: plateUrls.cyan!,
        magenta: plateUrls.magenta!,
        yellow: plateUrls.yellow!,
        black: plateUrls.black!,
      },
    };
    await writeFile(
      path.join(separationDirectory, `${jobId}.json`),
      JSON.stringify(separation),
      { flag: 'wx' }
    );

    await removePreviousRips(imageId, jobId);

    return NextResponse.json(
      { separation },
      {
        status: 201,
        headers: { Location: `/api/separations/${jobId}` },
      }
    );
  } catch (error) {
    console.error('Separation processing error:', error);
    return NextResponse.json(
      { error: 'Failed to process the image separation.' },
      { status: 500 }
    );
  }
}
