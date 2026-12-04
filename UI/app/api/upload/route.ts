// app/api/upload/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir, readdir } from 'fs/promises';
import path from 'path';
import sharp from 'sharp';



export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    const displayModeValue = formData.get('displayMode');

    if (
      displayModeValue !== null &&
      displayModeValue !== 'color' &&
      displayModeValue !== 'grayscale'
    ) {
      return NextResponse.json(
        { error: 'Invalid separation display mode.' },
        { status: 400 }
      );
    }

const displayMode = displayModeValue ?? 'color';

    if (!file) {
      return NextResponse.json({ error: 'No file received.' }, { status: 400 });
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json(
        { error: 'Only image files are allowed.' },
        { status: 400 }
      );
    }

    const profileValue = formData.get('profile');
    let profilePath: string | null = null;

    if (profileValue !== null) {
      if (
        typeof profileValue !== 'string' ||
        path.basename(profileValue) !== profileValue ||
        !/\.(icc|icm)$/i.test(profileValue)
      ) {
        return NextResponse.json(
          { error: 'Invalid ICC profile.' },
          { status: 400 }
        );
      }

      const profilesDirectory = path.join(process.cwd(), 'public', 'profiles');
      const profileFiles = await readdir(profilesDirectory);

      if (!profileFiles.includes(profileValue)) {
        return NextResponse.json(
          { error: 'Selected ICC profile was not found.' },
          { status: 400 }
        );
      }

      profilePath = path.join(profilesDirectory, profileValue);
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    await mkdir(uploadDir, { recursive: true });

    const timestamp = Date.now();
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const baseName = path.parse(safeName).name;

    // 1. Save Original File
    const originalFilename = `${timestamp}-${safeName}`;
    await writeFile(path.join(uploadDir, originalFilename), buffer);

    // 2. Convert image to CMYK raw buffer
    const cmykImage = profilePath
      ? sharp(buffer).withIccProfile(profilePath)
      : sharp(buffer).toColourspace('cmyk');
        const { data, info } = await cmykImage
          .raw()
          .toBuffer({ resolveWithObject: true });

    const pixelCount = info.width * info.height;

    // Helper to extract a single CMYK channel (0=C, 1=M, 2=Y, 3=K) and tint it for visual preview
    const generatePlate = async (
      channelIndex: number,
      tintColor: { r: number; g: number; b: number },
      suffix: string
    ) => {
      // Create an RGB buffer where white (255,255,255) = 0% ink and tintColor = 100% ink
      const rgbBuffer = Buffer.alloc(pixelCount * 3);

      for (let i = 0; i < pixelCount; i++) {
        // Ink density from 0.0 (no ink) to 1.0 (full ink)
        const ink = data[i * info.channels + channelIndex] / 255;

        if (displayMode === 'grayscale') {
          const gray = Math.round(255 - ink * 255);
          rgbBuffer[i * 3] = gray;
          rgbBuffer[i * 3 + 1] = gray;
          rgbBuffer[i * 3 + 2] = gray;
        } else {
          rgbBuffer[i * 3] = Math.round(255 - ink * (255 - tintColor.r));
          rgbBuffer[i * 3 + 1] = Math.round(255 - ink * (255 - tintColor.g));
          rgbBuffer[i * 3 + 2] = Math.round(255 - ink * (255 - tintColor.b));
        }
      }

      const plateFilename = `${timestamp}-${baseName}-${suffix}.png`;
      await sharp(rgbBuffer, {
        raw: { width: info.width, height: info.height, channels: 3 },
      })
        .png()
        .toFile(path.join(uploadDir, plateFilename));

      return `/uploads/${plateFilename}`;
    };

    // 3. Generate all 4 separation plates in parallel
    const [cyanUrl, magentaUrl, yellowUrl, blackUrl] = await Promise.all([
      generatePlate(0, { r: 0, g: 174, b: 239 }, 'C'),   // Cyan
      generatePlate(1, { r: 236, g: 0, b: 140 }, 'M'),   // Magenta
      generatePlate(2, { r: 255, g: 242, b: 0 }, 'Y'),   // Yellow
      generatePlate(3, { r: 35, g: 31, b: 32 }, 'K'),    // Key (Black)
    ]);

    return NextResponse.json({
      message: 'CMYK separation complete',
      originalUrl: `/uploads/${originalFilename}`,
      plates: {
        cyan: cyanUrl,
        magenta: magentaUrl,
        yellow: yellowUrl,
        black: blackUrl,
      },
    });
  } catch (error) {
    console.error('CMYK Separation Error:', error);
    return NextResponse.json(
      { error: 'Failed to process CMYK separation.' },
      { status: 500 }
    );
  }
}
