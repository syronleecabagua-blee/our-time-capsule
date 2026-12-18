import { Directory, File, Paths } from 'expo-file-system';

const folder = () => new Directory(Paths.document, 'capsule-photos');

export async function preservePhoto(uri) {
  const directory = folder();
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  const extension = uri.match(/\.([a-zA-Z0-9]{1,8})(?:\?.*)?$/)?.[1] ?? 'jpg';
  const destination = new File(directory, Date.now() + '-' + Math.random().toString(36).slice(2) + '.' + extension);
  await new File(uri).copy(destination);
  return destination.uri;
}

export function removePhoto(uri) {
  const prefix = folder().uri.replace(/\/$/, '') + '/';
  if (!uri || !uri.startsWith(prefix)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Keep the saved database record even if file cleanup fails.
  }
}
