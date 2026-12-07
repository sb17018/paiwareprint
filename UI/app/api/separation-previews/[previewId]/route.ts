import { NextResponse } from 'next/server';
import type { SeparationPreviewResource } from '@/lib/server/separations';
import { isResourceId, readResource } from '@/lib/server/resource-store';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ previewId: string }> }
) {
  const { previewId } = await params;
  if (!isResourceId(previewId)) {
    return NextResponse.json({ error: 'Invalid preview ID.' }, { status: 400 });
  }

  try {
    const preview = await readResource<SeparationPreviewResource>(previewId, 'preview');
    if (!preview) {
      return NextResponse.json({ error: 'Separation preview was not found.' }, { status: 404 });
    }
    return NextResponse.json({ preview });
  } catch (error) {
    console.error('Separation preview retrieval error:', error);
    return NextResponse.json(
      { error: 'Could not load separation preview.' },
      { status: 500 }
    );
  }
}
