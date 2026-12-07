import { stat, unlink } from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';

const uploadsDirectory = path.join(process.cwd(), 'public', 'uploads');
const imageExtensions = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.tif', '.tiff', '.bmp', '.avif',
]);

function isImageId(value: string): boolean {
  return (
    path.basename(value) === value &&
    imageExtensions.has(path.extname(value).toLowerCase()) &&
    !/-(C|M|Y|K)\.png$/i.test(value)
  );
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ imageId: string }> }
) {
  const { imageId } = await params;
  if (!isImageId(imageId)) {
    return NextResponse.json({ error: 'Invalid image ID.' }, { status: 400 });
  }

  try {
    const imageStat = await stat(path.join(uploadsDirectory, imageId));
    if (!imageStat.isFile()) {
      return NextResponse.json({ error: 'Image was not found.' }, { status: 404 });
    }
    return NextResponse.json({
      image: {
        id: imageId,
        name: imageId,
        url: `/uploads/${encodeURIComponent(imageId)}`,
        size: imageStat.size,
        updatedAt: imageStat.mtime.toISOString(),
      },
    });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
      return NextResponse.json({ error: 'Image was not found.' }, { status: 404 });
    }
    console.error('Image retrieval error:', error);
    return NextResponse.json({ error: 'Could not load image.' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ imageId: string }> }
) {
  const { imageId } = await params;
  if (!isImageId(imageId)) {
    return NextResponse.json({ error: 'Invalid image ID.' }, { status: 400 });
  }

  try {
    await unlink(path.join(uploadsDirectory, imageId));
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
      return NextResponse.json({ error: 'Image was not found.' }, { status: 404 });
    }
    console.error('Image deletion error:', error);
    return NextResponse.json({ error: 'Could not delete image.' }, { status: 500 });
  }
}
