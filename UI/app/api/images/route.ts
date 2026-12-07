import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { mkdir, readdir, writeFile } from 'fs/promises';
import sharp from 'sharp';

const uploadsDirectory = path.join(process.cwd(), 'public', 'uploads');
const imageExtensions = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.tif', '.tiff', '.bmp', '.avif',
]);

export async function GET() {
  try {
    await mkdir(uploadsDirectory, { recursive: true });
    const files = await readdir(uploadsDirectory, { withFileTypes: true });

    const images = files
      .filter(
        (file) =>
          file.isFile() &&
          imageExtensions.has(path.extname(file.name).toLowerCase()) &&
          !/-(C|M|Y|K)\.png$/i.test(file.name)
      )
      .map((file) => ({
        id: file.name,
        name: file.name,
        url: `/uploads/${encodeURIComponent(file.name)}`,
      }));

    return NextResponse.json({ images });
  } catch (error) {
    console.error('Image listing error:', error);
    return NextResponse.json(
      { error: 'Could not load images from uploads.' },
      { status: 500 }
    );
  }
}

const maxImageSize = 30 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No image file received.' }, { status: 400 });
    }

    if (file.size === 0 || file.size > maxImageSize) {
      return NextResponse.json(
        { error: 'Image must be non-empty and no larger than 30 MB.' },
        { status: 400 }
      );
    }

    const safeName = path
      .basename(file.name)
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/^\.+/, '');
    if (!safeName || !imageExtensions.has(path.extname(safeName).toLowerCase())) {
      return NextResponse.json({ error: 'Unsupported image file.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    try {
      const metadata = await sharp(buffer).metadata();
      if (!metadata.width || !metadata.height) {
        return NextResponse.json({ error: 'Invalid image file.' }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ error: 'Invalid image file.' }, { status: 400 });
    }

    await mkdir(uploadsDirectory, { recursive: true });

    const filename = `${randomUUID()}-${safeName}`;
    const imageAt300Dpi = await sharp(buffer)
      .withMetadata({ density: 300 })
      .toBuffer();
    await writeFile(path.join(uploadsDirectory, filename), imageAt300Dpi, {
      flag: 'wx',
    });

    return NextResponse.json(
      {
        image: {
          id: filename,
          name: filename,
          url: `/uploads/${encodeURIComponent(filename)}`,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Image upload error:', error);
    return NextResponse.json({ error: 'Could not save uploaded image.' }, { status: 500 });
  }
}