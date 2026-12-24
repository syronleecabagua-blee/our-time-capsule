import * as SQLite from 'expo-sqlite';

let database;
export function getDatabase() {
  if (!database) {
    database = (async () => {
      const db = await SQLite.openDatabaseAsync('memory-capsule.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS memories (
          id TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL,
          kind TEXT NOT NULL DEFAULT 'capsule',
          albumId TEXT,
          coverTheme TEXT,
          tapeStyle TEXT,
          letterPaper TEXT,
          letterSeal TEXT,
          unlockDate TEXT,
          body TEXT NOT NULL,
          momentDate TEXT NOT NULL,
          tags TEXT NOT NULL,
          photoUri TEXT,
          photoWidth REAL,
          photoHeight REAL,
          createdAt INTEGER NOT NULL,
          updatedAt INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS albums (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, createdAt INTEGER NOT NULL);
      `);
      const columns = await db.getAllAsync("PRAGMA table_info(memories)");
      if (!columns.some(column => column.name === "kind")) {
        await db.execAsync("ALTER TABLE memories ADD COLUMN kind TEXT NOT NULL DEFAULT 'capsule'");
      }
      if (!columns.some(column => column.name === "albumId")) {
        await db.execAsync("ALTER TABLE memories ADD COLUMN albumId TEXT");
      }
      if (!columns.some(column => column.name === "coverTheme")) await db.execAsync("ALTER TABLE memories ADD COLUMN coverTheme TEXT");
      if (!columns.some(column => column.name === "tapeStyle")) await db.execAsync("ALTER TABLE memories ADD COLUMN tapeStyle TEXT");
      for (const name of ['letterPaper', 'letterSeal', 'unlockDate']) {
        if (!columns.some(column => column.name === name)) await db.execAsync('ALTER TABLE memories ADD COLUMN ' + name + ' TEXT');
      }
      return db;
    })().catch(error => {
      database = undefined;
      throw error;
    });
  }
  return database;
}

export async function listMemories() {
  const db = await getDatabase();
  return db.getAllAsync('SELECT * FROM memories ORDER BY momentDate DESC, createdAt DESC');
}

export async function getMemory(id) {
  const db = await getDatabase();
  return db.getFirstAsync('SELECT * FROM memories WHERE id = ?', id);
}

export async function saveMemory(m) {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO memories
      (id, title, body, momentDate, tags, photoUri, photoWidth, photoHeight, createdAt, updatedAt, kind, albumId, coverTheme, tapeStyle, letterPaper, letterSeal, unlockDate)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
      title=excluded.title, body=excluded.body, momentDate=excluded.momentDate,
      tags=excluded.tags, photoUri=excluded.photoUri, photoWidth=excluded.photoWidth,
      photoHeight=excluded.photoHeight, updatedAt=excluded.updatedAt, kind=excluded.kind, albumId=excluded.albumId, coverTheme=excluded.coverTheme, tapeStyle=excluded.tapeStyle, letterPaper=excluded.letterPaper, letterSeal=excluded.letterSeal, unlockDate=excluded.unlockDate`,
    m.id, m.title, m.body, m.momentDate, m.tags, m.photoUri, m.photoWidth,
    m.photoHeight, m.createdAt, m.updatedAt, m.kind ?? 'capsule', m.albumId ?? null, m.coverTheme ?? null, m.tapeStyle ?? null, m.letterPaper ?? null, m.letterSeal ?? null, m.unlockDate ?? null,
  );
}

export async function deleteMemory(id) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM memories WHERE id = ?', id);
}

export async function listAlbums() {
  const db = await getDatabase();
  return db.getAllAsync("SELECT * FROM albums ORDER BY createdAt DESC");
}

export async function createAlbum(id, name) {
  const db = await getDatabase();
  await db.runAsync("INSERT INTO albums (id, name, createdAt) VALUES (?, ?, ?)", id, name, Date.now());
}

export async function deleteAlbum(id) {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async tx => {
    await tx.runAsync("UPDATE memories SET albumId = NULL WHERE albumId = ? AND kind = 'photo'", id);
    await tx.runAsync("DELETE FROM albums WHERE id = ?", id);
  });
}

export async function getSetting(key) {
  const db = await getDatabase();
  const row = await db.getFirstAsync("SELECT value FROM settings WHERE key = ?", key);
  return row?.value ?? null;
}
export async function setSetting(key, value) {
  const db = await getDatabase();
  if (value == null) await db.runAsync("DELETE FROM settings WHERE key = ?", key);
  else await db.runAsync("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", key, value);
}

export async function movePhotos(ids, albumId) {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async tx => {
    if (albumId != null && !(await tx.getFirstAsync('SELECT id FROM albums WHERE id = ?', albumId))) {
      throw new Error('Album not found');
    }
    const now = Date.now();
    for (const id of ids) {
      await tx.runAsync("UPDATE memories SET albumId = ?, updatedAt = ? WHERE id = ? AND kind = 'photo'", albumId ?? null, now, id);
    }
  });
}

export async function deletePhotos(ids) {
  const db = await getDatabase();
  const uris = [];
  await db.withExclusiveTransactionAsync(async tx => {
    for (const id of ids) {
      const photo = await tx.getFirstAsync("SELECT photoUri FROM memories WHERE id = ? AND kind = 'photo'", id);
      if (!photo) continue;
      await tx.runAsync("DELETE FROM memories WHERE id = ? AND kind = 'photo'", id);
      if (photo.photoUri) uris.push(photo.photoUri);
    }
  });
  return uris;
}
