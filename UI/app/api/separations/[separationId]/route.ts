import { NextResponse } from 'next/server';
import type { SeparationResource } from '@/lib/server/separations';
import { isResourceId, readResource } from '@/lib/server/resource-store';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ separationId: string }> }
) {
  const { separationId } = await params;
  if (!isResourceId(separationId)) {
    return NextResponse.json({ error: 'Invalid separation ID.' }, { status: 400 });
  }

  try {
    const separation = await readResource<SeparationResource>(separationId, 'separation');
    if (!separation) {
      return NextResponse.json({ error: 'Separation was not found.' }, { status: 404 });
    }
    return NextResponse.json({ separation });
  } catch (error) {
    console.error('Separation retrieval error:', error);
    return NextResponse.json(
      { error: 'Could not load separation.' },
      { status: 500 }
    );
  }
}
