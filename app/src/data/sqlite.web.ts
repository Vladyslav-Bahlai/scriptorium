// Веб-версия нужна только для скриншотов интерфейса при разработке.
// Настоящего SQLite в браузере нет, поэтому — крошечная заглушка в памяти,
// понимающая ровно те запросы, что делает repo.ts.
import type { Sql } from './repo';

export function openSql(): Sql {
  const notes = new Map<string, Record<string, unknown>>();
  const cats = new Map<string, Record<string, unknown>>();
  const meta = new Map<string, string>();
  const cols = 'id,title,body,created,updated,updatedBy,category,color,background,font,pinned,locked,trashed,trashedAt,reminder,source,rev,extra'.split(',');
  return {
    exec: () => {},
    tx: (fn) => fn(),
    run: (sql, p = []) => {
      if (sql.includes('INTO meta')) meta.set('schema', String(p[0]));
      else if (sql.includes('INTO notes')) {
        const o: Record<string, unknown> = {};
        cols.forEach((c, i) => (o[c] = p[i]));
        notes.set(String(o.id), o);
      } else if (sql.startsWith('DELETE FROM notes')) notes.delete(String(p[0]));
      else if (sql.includes('INTO categories')) cats.set(String(p[0]), { id: p[0], name: p[1], color: p[2], ord: p[3] });
      else if (sql.startsWith('DELETE FROM categories')) cats.delete(String(p[0]));
      else if (sql.startsWith('UPDATE notes SET category=NULL')) notes.forEach((n) => n.category === p[0] && (n.category = null));
    },
    all: <T,>(sql: string) => {
      if (sql.includes('FROM meta')) return (meta.has('schema') ? [{ value: meta.get('schema') }] : []) as T[];
      if (sql.includes('FROM categories')) return [...cats.values()].sort((a, b) => Number(a.ord) - Number(b.ord)) as T[];
      if (sql.includes('trashed=1')) return [] as T[];
      if (sql.includes('FROM notes')) return [...notes.values()] as T[];
      return [] as T[];
    },
  };
}
