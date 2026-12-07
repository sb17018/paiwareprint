import { mkdir, readFile, readdir } from 'fs/promises';
import path from 'path';

const resourceDirectory = path.join(
  process.cwd(),
  'public',
  'uploads',
  'separations'
);
const resourceIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isResourceId(value: string): boolean {
  return resourceIdPattern.test(value);
}

function getResourceFilename(id: string, type: 'preview' | 'separation'): string {
  return type === 'preview' ? `${id}-preview.json` : `${id}.json`;
}

export async function readResource<T>(
  id: string,
  type: 'preview' | 'separation'
): Promise<T | null> {
  if (!isResourceId(id)) return null;

  try {
    const contents = await readFile(
      path.join(resourceDirectory, getResourceFilename(id, type)),
      'utf8'
    );
    return JSON.parse(contents) as T;
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

export async function listResources<T extends { createdAt: string }>(
  type: 'preview' | 'separation'
): Promise<T[]> {
  await mkdir(resourceDirectory, { recursive: true });
  const files = await readdir(resourceDirectory);
  const suffix = type === 'preview' ? '-preview.json' : '.json';
  const matchingFiles = files.filter((filename) => {
    if (!filename.endsWith(suffix)) return false;
    const id = filename.slice(0, -suffix.length);
    return isResourceId(id);
  });

  const resources = await Promise.all(
    matchingFiles.map(async (filename) => {
      const contents = await readFile(path.join(resourceDirectory, filename), 'utf8');
      return JSON.parse(contents) as T;
    })
  );
  return resources.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
