import { readdir } from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';

const uploadsDirectory = path.join(process.cwd(), 'public', 'uploads');
const imageExtensions = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.tif', '.tiff', '.bmp', '.avif',
]);

export async function GET() {
  try {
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