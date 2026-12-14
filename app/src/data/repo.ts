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

const SCHEMA_VERSION = 1;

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
      db.run(`INSERT OR REPLACE INTO meta(key,value) VALUES('schema',?)`, [String(SCHEMA_VERSION)]);
    });
  }
}

type Row = Omit<Note, 'pinned' | 'locked' | 'trashed' | 'extra'> & {
  pinned: number; locked: number; trashed: number; extra: string;
};

const fromRow = (r: Row): Note => ({
  ...r,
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
