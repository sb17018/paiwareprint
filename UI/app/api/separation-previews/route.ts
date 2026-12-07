import { NextRequest, NextResponse } from 'next/server';
import {
  processSeparation,
  type SeparationPreviewResource,
} from '@/lib/server/separations';
import { listResources } from '@/lib/server/resource-store';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const previews = await listResources<SeparationPreviewResource>('preview');
    return NextResponse.json({ previews });
  } catch (error) {
    console.error('Separation preview listing error:', error);
    return NextResponse.json(
      { error: 'Could not load separation previews.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return processSeparation(request, 'preview');
}
