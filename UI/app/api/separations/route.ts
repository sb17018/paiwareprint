import { NextRequest, NextResponse } from 'next/server';
import {
  processSeparation,
  type SeparationResource,
} from '@/lib/server/separations';
import { listResources } from '@/lib/server/resource-store';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const separations = await listResources<SeparationResource>('separation');
    return NextResponse.json({ separations });
  } catch (error) {
    console.error('Separation listing error:', error);
    return NextResponse.json(
      { error: 'Could not load separations.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return processSeparation(request, 'rip');
}
