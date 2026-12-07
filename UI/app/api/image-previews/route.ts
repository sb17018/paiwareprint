import { NextRequest, NextResponse } from 'next/server';
import {
  ImagePreparationError,
  maxImageSize,
  prepareImageAt300Dpi,
} from '@/lib/server/image-processing';

export const runtime = 'nodejs';

const imageMimeTypes: Record<string, string> = {
  avif: 'image/avif',
  gif: 'image/gif',
  jpeg: 'image/jpeg',
  png: 'image/png',
  tiff: 'image/tiff',
  webp: 'image/webp',
};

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

    const prepared = await prepareImageAt300Dpi(Buffer.from(await file.arrayBuffer()));
    const contentType = imageMimeTypes[prepared.format];
    if (!contentType) {
      return NextResponse.json({ error: 'Unsupported image format.' }, { status: 400 });
    }

    return new NextResponse(new Uint8Array(prepared.buffer), {
      headers: {
        'Cache-Control': 'no-store',
        'Content-Type': contentType,
        'X-Image-Dpi': '300',
        'X-Image-Height': String(prepared.height),
        'X-Image-Width': String(prepared.width),
      },
    });
  } catch (error) {
    if (error instanceof ImagePreparationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Image preview preparation error:', error);
    return NextResponse.json(
      { error: 'Could not prepare image preview.' },
      { status: 500 }
    );
  }
}
