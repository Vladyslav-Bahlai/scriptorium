import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import type { Sql } from '../src/data/repo';
import { Store } from '../src/data/store';
import { SyncEngine } from '../src/sync/engine';
import { parseNote, serializeNote, newNote } from '../src/note-format';
import { FakeDriveServer } from './fake-drive';

function sql(): Sql {
  const raw = new DatabaseSync(':memory:');
  return {
    exec: (s) => raw.exec(s),
    run: (s, p = []) => { raw.prepare(s).run(...(p as never[])); },
    all: (s, p = []) => raw.prepare(s).all(...(p as never[])) as never,
    tx: (fn) => { raw.exec('BEGIN'); try { fn(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; } },
  };
}
let clock = Date.parse('2026-12-14T10:00:00Z');
const tick = () => new Date((clock += 1000));
function device(name: string, drive: FakeDriveServer) {
  const db = sql();
  const store = new Store(db, name, tick);
  return { store, db, sync: new SyncEngine(store, db, drive.client(), name) };
}

describe('синхронизация через Drive', () => {
  it('обычное редактирование на одном телефоне не даёт конфликтов, даже если Drive меняет версию сам', async () => {
    const d = new FakeDriveServer();
    const A = device('A', d);
    const n = A.store.create({ title: 'Покупки', body: '- [ ] хлеб' });
    for (let i = 0; i < 6; i++) {
      await A.sync.sync();
      // настоящий Drive иногда поднимает версию уже после ответа (тот же текст)
      const f = [...d.files.values()][0];
      d.edit(f.id, f.content);
      A.store.update(n.id, { body: '- [ ] хлеб\n- [ ] сыр ' + i }, { immediate: true });
      await A.sync.sync();
    }
    expect(A.store.all().filter((x) => !x.trashed).length).toBe(1);
    expect(A.store.get(n.id)?.body).toContain('сыр 5');
  });

  it('правка на A видна на B', async () => {
    const d = new FakeDriveServer();
    const A = device('A', d), B = device('B', d);
    const n = A.store.create({ title: 'Ёлка', body: '- [ ] гирлянда' });
    await A.sync.sync();
    await B.sync.sync();
    expect(B.store.get(n.id)?.title).toBe('Ёлка');
    A.store.update(n.id, { body: '- [x] гирлянда' });
    await A.sync.sync();
    await B.sync.sync();
    expect(B.store.get(n.id)?.body).toBe('- [x] гирлянда');
    expect(d.files.size).toBe(1);
  });

  it('пустые заметки не отправляются', async () => {
    const d = new FakeDriveServer();
    const A = device('A', d);
    A.store.create();
    await A.sync.sync();
    expect(d.files.size).toBe(0);
  });

  it('одновременная правка: заметка «(конфликт)» и ни одного потерянного символа', async () => {
    const d = new FakeDriveServer();
    const A = device('A', d), B = device('B', d);
    const n = A.store.create({ title: 'Список', body: 'общее' });
    await A.sync.sync(); await B.sync.sync();
    A.store.update(n.id, { body: 'версия A' });
    B.store.update(n.id, { body: 'версия B (позже)' });
    await A.sync.sync();
    const r = await B.sync.sync();
    expect(r.conflicts).toBe(1);
    await A.sync.sync(); await B.sync.sync();
    for (const dev of [A, B]) {
      const bodies = dev.store.all().map((x) => x.body).sort();
      expect(bodies).toEqual(['версия A', 'версия B (позже)']);
      expect(dev.store.all().some((x) => x.title === 'Список (конфликт)')).toBe(true);
    }
  });

  it('удаление против правки: правка побеждает', async () => {
    const d = new FakeDriveServer();
    const A = device('A', d), B = device('B', d);
    const n = A.store.create({ body: 'x' });
    await A.sync.sync(); await B.sync.sync();
    A.store.deleteForever(n.id);
    B.store.update(n.id, { body: 'правка B' });
    await A.sync.sync(); await B.sync.sync(); await A.sync.sync();
    expect(B.store.get(n.id)?.body).toBe('правка B');
    expect(A.store.get(n.id)?.body).toBe('правка B');
  });

  it('удаление доходит до другого устройства', async () => {
    const d = new FakeDriveServer();
    const A = device('A', d), B = device('B', d);
    const n = A.store.create({ body: 'x' });
    await A.sync.sync(); await B.sync.sync();
    A.store.deleteForever(n.id);
    await A.sync.sync(); await B.sync.sync();
    expect(B.store.get(n.id)).toBeUndefined();
  });

  it('офлайн 100 правок — всё доходит; обрыв сети посреди — ничего не теряется', async () => {
    const d = new FakeDriveServer();
    const A = device('A', d), B = device('B', d);
    const ids = Array.from({ length: 100 }, (_, i) => A.store.create({ title: 'n' + i, body: 'текст ' + i }).id);
    d.failNext = 0;
    // сеть падает на 40-м запросе
    const client = d.client();
    let calls = 0;
    const flaky = new Proxy(client, { get: (t, k) => async (...a: unknown[]) => { if (++calls === 40) throw new Error('network'); return (t as any)[k](...a); } });
    const A2 = new SyncEngine(A.store, A.db, flaky as never, 'A');
    await expect(A2.sync()).rejects.toThrow();
    await A.sync.sync(); // повтор после обрыва
    await B.sync.sync();
    expect(B.store.all().length).toBe(100);
    expect(d.files.size).toBe(100); // без дублей
    for (const id of ids) expect(B.store.get(id)).toBeDefined();
  });

  it('файл, записанный Claude (MCP) в нашем формате, появляется в приложении; чужие файлы не ломают синхронизацию', async () => {
    const d = new FakeDriveServer();
    const A = device('A', d);
    await A.sync.sync();
    const fromClaude = newNote('01CLAUDE000000000000000000', '2026-12-14T12:00:00.000Z', 'mcp', { title: 'От Claude', body: 'привет' });
    d.put(`${fromClaude.id}.md`, serializeNote(fromClaude));
    d.put('spike.md', '# просто текст без шапки');
    const r = await A.sync.sync();
    expect(r.pulled).toBe(1);
    expect(A.store.get(fromClaude.id)?.title).toBe('От Claude');
    // правка Claude в существующей заметке
    const f = d.byName(`${fromClaude.id}.md`)!;
    d.edit(f.id, serializeNote({ ...parseNote(f.content), body: 'привет!!', rev: 2 }));
    await A.sync.sync();
    expect(A.store.get(fromClaude.id)?.body).toBe('привет!!');
  });

  it('первая синхронизация на новом телефоне скачивает всё', async () => {
    const d = new FakeDriveServer();
    const A = device('A', d);
    for (let i = 0; i < 749; i++) A.store.create({ body: 'заметка ' + i });
    await A.sync.sync();
    const C = device('C', d);
    await C.sync.sync();
    expect(C.store.all().length).toBe(749);
  });
});
