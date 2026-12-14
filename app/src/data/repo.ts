// Хранилище на устройстве: SQLite. Здесь только SQL — без React и без expo,
// чтобы тот же код проверялся тестами на настоящем SQLite (node:sqlite).
import type { Note } from '../note-format';

export interface Sql {
  exec(sql: string): void;
  run(sql: string, params?: unknown[]): void;
  all<T>(sql: string, params?: unknown[]): T[];
  tx(fn: () => void): void;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  ord: number;
}

const SCHEMA_VERSION = 2;

export function migrate(db: Sql) {
  db.exec(`CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)`);
  const row = db.all<{ value: string }>(`SELECT value FROM meta WHERE key='schema'`)[0];
  const v = row ? Number(row.value) : 0;
  if (v < 1) {
    db.tx(() => {
      db.exec(`CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '',
        created TEXT NOT NULL, updated TEXT NOT NULL, updatedBy TEXT NOT NULL DEFAULT '',
        category TEXT, color TEXT NOT NULL, background TEXT NOT NULL, font TEXT NOT NULL,
        pinned INTEGER NOT NULL DEFAULT 0, locked INTEGER NOT NULL DEFAULT 0,
        trashed INTEGER NOT NULL DEFAULT 0, trashedAt TEXT, reminder TEXT, source TEXT,
        rev INTEGER NOT NULL DEFAULT 1, extra TEXT NOT NULL DEFAULT '{}',
        dirty INTEGER NOT NULL DEFAULT 1
      )`);
      db.exec(`CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL, ord INTEGER NOT NULL)`);
      db.run(`INSERT OR REPLACE INTO meta(key,value) VALUES('schema','1')`);
    });
  }
  if (v < 2) {
    // Синхронизация: где лежит копия в Drive, её версия и какая ревизия заметки уже отправлена.
    db.tx(() => {
      db.exec(`ALTER TABLE notes ADD COLUMN driveId TEXT`);
      db.exec(`ALTER TABLE notes ADD COLUMN driveVersion TEXT`);
      db.exec(`ALTER TABLE notes ADD COLUMN syncedRev INTEGER NOT NULL DEFAULT 0`);
      db.exec(`CREATE TABLE IF NOT EXISTS tombstones (id TEXT PRIMARY KEY, driveId TEXT)`);
      db.exec(`CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT)`);
      db.run(`INSERT OR REPLACE INTO meta(key,value) VALUES('schema',?)`, [String(SCHEMA_VERSION)]);
    });
  }
}

export type SyncMeta = { driveId: string | null; driveVersion: string | null; syncedRev: number };

export function getSyncMeta(db: Sql, id: string): SyncMeta | null {
  return db.all<SyncMeta>(`SELECT driveId, driveVersion, syncedRev FROM notes WHERE id=?`, [id])[0] ?? null;
}
export function setSyncMeta(db: Sql, id: string, m: SyncMeta) {
  db.run(`UPDATE notes SET driveId=?, driveVersion=?, syncedRev=? WHERE id=?`, [m.driveId, m.driveVersion, m.syncedRev, id]);
}
export function findByDriveId(db: Sql, driveId: string): string | null {
  return db.all<{ id: string }>(`SELECT id FROM notes WHERE driveId=?`, [driveId])[0]?.id ?? null;
}
export function dirtyIds(db: Sql): string[] {
  return db.all<{ id: string }>(`SELECT id FROM notes WHERE rev <> syncedRev`).map((r) => r.id);
}
export function addTombstone(db: Sql, id: string, driveId: string | null) {
  if (driveId) db.run(`INSERT OR REPLACE INTO tombstones(id, driveId) VALUES(?,?)`, [id, driveId]);
}
export function listTombstones(db: Sql): { id: string; driveId: string }[] {
  return db.all(`SELECT id, driveId FROM tombstones`);
}
export function removeTombstone(db: Sql, id: string) {
  db.run(`DELETE FROM tombstones WHERE id=?`, [id]);
}
export function kvGet(db: Sql, key: string): string | null {
  return db.all<{ value: string }>(`SELECT value FROM kv WHERE key=?`, [key])[0]?.value ?? null;
}
export function kvSet(db: Sql, key: string, value: string | null) {
  if (value === null) db.run(`DELETE FROM kv WHERE key=?`, [key]);
  else db.run(`INSERT OR REPLACE INTO kv(key,value) VALUES(?,?)`, [key, value]);
}

type Row = Omit<Note, 'pinned' | 'locked' | 'trashed' | 'extra'> & {
  pinned: number; locked: number; trashed: number; extra: string;
};

const fromRow = ({ driveId: _a, driveVersion: _b, syncedRev: _c, dirty: _d, ...r }: Row & Record<string, unknown>): Note => ({
  ...(r as Row),
  pinned: !!r.pinned, locked: !!r.locked, trashed: !!r.trashed,
  extra: safeJson(r.extra),
});

function safeJson(s: string): Record<string, unknown> {
  try { return JSON.parse(s) ?? {}; } catch { return {}; }
}

export function listNotes(db: Sql): Note[] {
  return db.all<Row>(`SELECT * FROM notes ORDER BY updated DESC`).map(fromRow);
}

export function saveNote(db: Sql, n: Note) {
  db.run(
    `INSERT INTO notes (id,title,body,created,updated,updatedBy,category,color,background,font,pinned,locked,trashed,trashedAt,reminder,source,rev,extra,dirty)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)
     ON CONFLICT(id) DO UPDATE SET title=excluded.title, body=excluded.body, updated=excluded.updated,
       updatedBy=excluded.updatedBy, category=excluded.category, color=excluded.color, background=excluded.background,
       font=excluded.font, pinned=excluded.pinned, locked=excluded.locked, trashed=excluded.trashed,
       trashedAt=excluded.trashedAt, reminder=excluded.reminder, source=excluded.source, rev=excluded.rev,
       extra=excluded.extra, dirty=1`,
    [n.id, n.title, n.body, n.created, n.updated, n.updatedBy, n.category, n.color, n.background, n.font,
      n.pinned ? 1 : 0, n.locked ? 1 : 0, n.trashed ? 1 : 0, n.trashedAt, n.reminder, n.source, n.rev,
      JSON.stringify(n.extra ?? {})],
  );
}

export function deleteNote(db: Sql, id: string) {
  const m = db.all<{ driveId: string | null }>(`SELECT driveId FROM notes WHERE id=?`, [id])[0];
  if (m?.driveId) db.run(`INSERT OR REPLACE INTO tombstones(id, driveId) VALUES(?,?)`, [id, m.driveId]);
  db.run(`DELETE FROM notes WHERE id=?`, [id]);
}

/** Удаляет из корзины заметки, лежащие там дольше `days` дней. Возвращает их id. */
export function purgeTrash(db: Sql, now: Date, days = 30): string[] {
  const limit = new Date(now.getTime() - days * 86400000).toISOString();
  const ids = db.all<{ id: string }>(`SELECT id FROM notes WHERE trashed=1 AND trashedAt IS NOT NULL AND trashedAt < ?`, [limit]).map((r) => r.id);
  for (const id of ids) deleteNote(db, id);
  return ids;
}

export function listCategories(db: Sql): Category[] {
  return db.all<Category>(`SELECT * FROM categories ORDER BY ord`);
}

export function saveCategory(db: Sql, c: Category) {
  db.run(`INSERT OR REPLACE INTO categories(id,name,color,ord) VALUES(?,?,?,?)`, [c.id, c.name, c.color, c.ord]);
}

export function deleteCategory(db: Sql, id: string) {
  db.tx(() => {
    db.run(`UPDATE notes SET category=NULL, dirty=1 WHERE category=?`, [id]);
    db.run(`DELETE FROM categories WHERE id=?`, [id]);
  });
}
