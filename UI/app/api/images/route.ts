import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { mkdir, readdir, writeFile } from 'fs/promises';
import {
  ImagePreparationError,
  maxImageSize,
  prepareImageAt300Dpi,
} from '@/lib/server/image-processing';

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
        name: file.name.replace(
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i,
          ''
        ),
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

    const prepared = await prepareImageAt300Dpi(Buffer.from(await file.arrayBuffer()));

    await mkdir(uploadsDirectory, { recursive: true });

    const filename = `${randomUUID()}-${safeName}`;
    await writeFile(path.join(uploadsDirectory, filename), prepared.buffer, {
      flag: 'wx',
    });

    return NextResponse.json(
      {
        image: {
          id: filename,
          name: path.basename(file.name),
          url: `/uploads/${encodeURIComponent(filename)}`,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof ImagePreparationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Image upload error:', error);
    return NextResponse.json({ error: 'Could not save uploaded image.' }, { status: 500 });
  }
}