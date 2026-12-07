import { stat, unlink } from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';

const profilesDirectory = path.join(process.cwd(), 'public', 'profiles');

function isProfileId(value: string): boolean {
  return (
    path.basename(value) === value &&
    /^\.(icc|icm)$/i.test(path.extname(value))
  );
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ profileId: string }> }
) {
  const { profileId } = await params;
  if (!isProfileId(profileId)) {
    return NextResponse.json({ error: 'Invalid profile ID.' }, { status: 400 });
  }

  try {
    const profileStat = await stat(path.join(profilesDirectory, profileId));
    if (!profileStat.isFile()) {
      return NextResponse.json({ error: 'ICC profile was not found.' }, { status: 404 });
    }
    return NextResponse.json({
      profile: {
        id: profileId,
        name: profileId,
        size: profileStat.size,
        updatedAt: profileStat.mtime.toISOString(),
      },
    });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
      return NextResponse.json({ error: 'ICC profile was not found.' }, { status: 404 });
    }
    console.error('Profile retrieval error:', error);
    return NextResponse.json({ error: 'Could not load ICC profile.' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ profileId: string }> }
) {
  const { profileId } = await params;
  if (!isProfileId(profileId)) {
    return NextResponse.json({ error: 'Invalid profile ID.' }, { status: 400 });
  }

  try {
    await unlink(path.join(profilesDirectory, profileId));
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
      return NextResponse.json({ error: 'ICC profile was not found.' }, { status: 404 });
    }
    console.error('Profile deletion error:', error);
    return NextResponse.json({ error: 'Could not delete ICC profile.' }, { status: 500 });
  }
}
