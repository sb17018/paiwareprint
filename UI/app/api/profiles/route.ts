import { mkdir, readdir, writeFile } from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';

const profilesDirectory = path.join(process.cwd(), 'public', 'profiles');
const maxProfileSize = 20 * 1024 * 1024;

export async function GET() {
  try {
    await mkdir(profilesDirectory, { recursive: true });
    const files = await readdir(profilesDirectory);

    const profiles = files
      .filter((name) => /\.(icc|icm)$/i.test(name))
      .map((name) => ({ id: name, name }));

    return NextResponse.json({ profiles });
  } catch (error) {
    console.error('Profile listing error:', error);
    return NextResponse.json(
      { error: 'Could not load ICC profiles.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await mkdir(profilesDirectory, { recursive: true });

    const formData = await request.formData();
    const profile = formData.get('profile');

    if (!(profile instanceof File)) {
      return NextResponse.json(
        { error: 'No ICC profile received.' },
        { status: 400 }
      );
    }

    if (!/\.(icc|icm)$/i.test(profile.name)) {
      return NextResponse.json(
        { error: 'Only .icc and .icm files are allowed.' },
        { status: 400 }
      );
    }

    if (profile.size === 0 || profile.size > maxProfileSize) {
      return NextResponse.json(
        { error: 'Profile must be non-empty and no larger than 20 MB.' },
        { status: 400 }
      );
    }

    const safeName = path
      .basename(profile.name)
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/^\.+/, '');

    if (!safeName || !/\.(icc|icm)$/i.test(safeName)) {
      return NextResponse.json(
        { error: 'Invalid profile filename.' },
        { status: 400 }
      );
    }

    const existingFiles = await readdir(profilesDirectory);
    if (existingFiles.includes(safeName)) {
      return NextResponse.json(
        { error: 'A profile with that filename already exists.' },
        { status: 409 }
      );
    }

    await writeFile(
      path.join(profilesDirectory, safeName),
      Buffer.from(await profile.arrayBuffer()),
      { flag: 'wx' }
    );

    return NextResponse.json(
      { profile: { id: safeName, name: safeName } },
      { status: 201 }
    );
  } catch (error) {
    console.error('Profile upload error:', error);
    return NextResponse.json(
      { error: 'Could not save ICC profile.' },
      { status: 500 }
    );
  }
}