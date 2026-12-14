import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import type { Sql } from '../src/data/repo';
import { listNotes } from '../src/data/repo';
import { Store, SAVE_DELAY } from '../src/data/store';
import { matches, snippet, humanDate, ulid } from '../src/text';

function memSql(file = ':memory:'): Sql & { raw: DatabaseSync } {
  const raw = new DatabaseSync(file);
  return {
    raw,
    exec: (s) => raw.exec(s),
    run: (s, p = []) => { raw.prepare(s).run(...(p as never[])); },
    all: (s, p = []) => raw.prepare(s).all(...(p as never[])) as never,
    tx: (fn) => { raw.exec('BEGIN'); try { fn(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; } },
  };
}

describe('надёжность сохранения (этот тест нельзя отключать)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('набранный текст оказывается в SQLite не позже SAVE_DELAY', () => {
    const db = memSql();
    const s = new Store(db, 'test');
    const n = s.create();
    for (const ch of 'Привет, ёлка') s.update(n.id, { body: (s.get(n.id)!.body + ch) });
    vi.advanceTimersByTime(SAVE_DELAY + 1);
    expect(listNotes(db).find((x) => x.id === n.id)!.body).toBe('Привет, ёлка');
  });

  it('уход в фон (flushAll) сохраняет мгновенно, а новая сессия видит текст после «убийства»', () => {
    const file = `/tmp/scr-${Date.now()}.db`;
    const db = memSql(file);
    const s = new Store(db, 'test');
    const n = s.create();
    s.update(n.id, { title: 'Не потерять', body: 'важный текст' });
    s.flushAll(); // AppState → background
    db.raw.close(); // процесс убит
    const s2 = new Store(memSql(file), 'test');
    expect(s2.get(n.id)!.body).toBe('важный текст');
    expect(s2.get(n.id)!.title).toBe('Не потерять');
  });

  it('пустая заметка не сохраняется, непустая — остаётся', () => {
    const s = new Store(memSql(), 'test');
    const a = s.create();
    s.dropIfEmpty(a.id);
    expect(s.get(a.id)).toBeUndefined();
    const b = s.create({ body: 'x' });
    s.dropIfEmpty(b.id);
    expect(s.get(b.id)).toBeDefined();
  });
});

describe('корзина и категории', () => {
  it('корзина: в корзину, восстановление, автоочистка через 30 дней', () => {
    let now = new Date('2026-12-01T10:00:00Z');
    const db = memSql();
    const s = new Store(db, 't', () => now);
    const n = s.create({ body: 'x', pinned: true });
    s.trash(n.id);
    expect(s.get(n.id)!.trashed).toBe(true);
    expect(s.get(n.id)!.pinned).toBe(false);
    s.restore(n.id);
    expect(s.get(n.id)!.trashed).toBe(false);
    s.trash(n.id);
    now = new Date('2027-01-05T10:00:00Z');
    const s2 = new Store(db, 't', () => now);
    expect(s2.get(n.id)).toBeUndefined();
  });
  it('удаление категории не удаляет заметки', () => {
    const s = new Store(memSql(), 't');
    const c = s.addCategory('Сказки', 'peach');
    const n = s.create({ body: 'x', category: c.id });
    s.removeCategory(c.id);
    expect(s.get(n.id)!.category).toBeNull();
    expect(s.categories()).toHaveLength(0);
  });
});

describe('поиск и даты', () => {
  it('ёлка находится по «елка» и наоборот, регистр не важен', () => {
    expect(matches('Собрать Ёлку', 'елку')).toBe(true);
    expect(matches('собрать елку', 'ЁЛКУ')).toBe(true);
    expect(matches('собрать елку', 'шар')).toBe(false);
    expect(snippet('много слов про Ёлку и шары', 'елку')![1]).toBe('Ёлку');
  });
  it('даты по-русски', () => {
    const now = new Date(2026, 11, 14, 20);
    expect(humanDate(new Date(2026, 11, 14, 9).toISOString(), now)).toBe('сегодня');
    expect(humanDate(new Date(2026, 11, 13, 9).toISOString(), now)).toBe('вчера');
    expect(humanDate(new Date(2026, 11, 2).toISOString(), now)).toBe('2 декабря');
    expect(humanDate(new Date(2025, 0, 2).toISOString(), now)).toBe('2 января 2025');
  });
  it('ULID сортируется по времени', () => {
    expect(ulid(1000) < ulid(2000)).toBe(true);
    expect(ulid()).toHaveLength(26);
  });
});
