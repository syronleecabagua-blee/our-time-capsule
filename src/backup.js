import { parseDay, localDate } from './anniversary';
import { File, Directory, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { createAlbum, getSetting, listAlbums, listMemories, saveMemory, setSetting } from './db';
import { removePhoto } from './photos';

export async function exportBackup() {
  const [memories, albums, anniversary] = await Promise.all([
    listMemories(), listAlbums(), getSetting('anniversaryDate'),
  ]);
  const records = [];
  for (const memory of memories) {
    let photo = null;
    if (memory.photoUri) {
      const file = new File(memory.photoUri);
      photo = {
        extension: memory.photoUri.match(/\.([a-zA-Z0-9]{1,8})$/)?.[1] || 'jpg',
        base64: await file.base64(),
      };
    }
    records.push({ ...memory, photoUri: null, photo });
  }
  const data = { format: 'memorycapsule-backup', version: 1, exportedAt: new Date().toISOString(), memories: records, albums, anniversary };
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing unavailable');
  const output = new File(Paths.cache, 'MemoryCapsule-Backup-' + Date.now() + '.json');
  output.create();
  await output.write(JSON.stringify(data));
  await Sharing.shareAsync(output.uri, { mimeType: 'application/json', dialogTitle: 'Save or share backup' });
}

export async function chooseBackup() {
  const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, type: '*/*' });
  if (result.canceled || !result.assets?.length) return null;
  const data = JSON.parse(await new File(result.assets[0].uri).text());
  if (data?.format !== 'memorycapsule-backup' || data.version !== 1 ||
      !Array.isArray(data.memories) || !Array.isArray(data.albums) ||
      !data.memories.every(m => m && typeof m.id === 'string' && typeof m.title === 'string' &&
        typeof m.body === 'string' && typeof m.momentDate === 'string' && typeof m.tags === 'string' &&
        (m.kind !== 'timecapsule' || !!parseDay(m.unlockDate))) ||
      !data.albums.every(a => a && typeof a.id === 'string' && typeof a.name === 'string')) {
    throw new Error('Unrecognized backup');
  }
  return data;
}

async function restorePhoto(photo) {
  if (!photo) return null;
  if (typeof photo.base64 !== 'string') throw new Error('Photo missing');
  const dir = new Directory(Paths.document, 'capsule-photos');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const ext = /^[a-zA-Z0-9]{1,8}$/.test(photo.extension || '') ? photo.extension : 'jpg';
  const file = new File(dir, Date.now() + '-' + Math.random().toString(36).slice(2) + '.' + ext);
  const bytes = Uint8Array.from(atob(photo.base64), c => c.charCodeAt(0));
  file.create();
  try { await file.write(bytes); } catch (error) { if (file.exists) file.delete(); throw error; }
  return file.uri;
}

export async function restoreBackup(data) {
  const [current, folders, anniversary] = await Promise.all([listMemories(), listAlbums(), getSetting('anniversaryDate')]);
  const ids = new Set(current.map(m => m.id));
  const albumIds = new Set(folders.map(a => a.id));
  for (const album of data.albums) {
    if (!albumIds.has(album.id)) {
      await createAlbum(album.id, album.name);
      albumIds.add(album.id);
    }
  }
  let restored = 0;
  for (const record of data.memories) {
    if (ids.has(record.id)) continue;
    let uri = null;
    try {
      uri = await restorePhoto(record.photo);
      await saveMemory({
        id: record.id, title: record.title, body: record.body, momentDate: record.momentDate, tags: record.tags,
        kind: ['capsule', 'timecapsule', 'photo', 'letter'].includes(record.kind) ? record.kind : 'capsule',
        albumId: albumIds.has(record.albumId) ? record.albumId : null,
        coverTheme: record.coverTheme ?? null, tapeStyle: record.tapeStyle ?? null,
        letterPaper: record.letterPaper ?? null, letterSeal: record.letterSeal ?? null,
        unlockDate: typeof record.unlockDate === "string" && parseDay(record.unlockDate) ? record.unlockDate : null,
        photoUri: uri, photoWidth: record.photoWidth || null, photoHeight: record.photoHeight || null,
        createdAt: Number(record.createdAt) || Date.now(), updatedAt: Number(record.updatedAt) || Date.now(),
      });
      ids.add(record.id);
      restored++;
    } catch (error) {
      if (uri) removePhoto(uri);
      throw error;
    }
  }
  if (!anniversary && typeof data.anniversary === 'string') {
    if (parseDay(data.anniversary) && data.anniversary <= localDate()) await setSetting('anniversaryDate', data.anniversary);
  }
  return restored;
}
