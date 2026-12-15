// Движок синхронизации: SQLite на телефоне ↔ папка Scriptorium/notes в Google Drive.
// Правила:
//  • Локальная база главная на устройстве; Drive — общая точка встречи устройств и Claude.
//  • Неотправленная локальная правка никогда не затирается: при расхождении побеждает более поздняя
//    правка, проигравшая версия сохраняется отдельной заметкой «(конфликт)».
//  • Удаление против правки: правка побеждает.
import { parseNote, serializeNote, type Note } from '../note-format';
import * as repo from '../data/repo';
import type { Store } from '../data/store';
import type { DriveApi, RemoteFile } from './drive-api';

export type SyncResult = { pulled: number; pushed: number; conflicts: number; deleted: number };

const fileName = (id: string) => `${id}.md`;
const sameContent = (a: Note, b: Note) =>
  serializeNote({ ...a, rev: 0, updatedBy: '', extra: {} }) === serializeNote({ ...b, rev: 0, updatedBy: '', extra: {} });

export class SyncEngine {
  private running: Promise<SyncResult> | null = null;

  constructor(private store: Store, private db: repo.Sql, private drive: DriveApi, private device: string) {}

  /** Один цикл. Параллельные вызовы склеиваются в один. */
  sync(): Promise<SyncResult> {
    if (!this.running) this.running = this.cycle().finally(() => (this.running = null));
    return this.running;
  }

  private async cycle(): Promise<SyncResult> {
    const r: SyncResult = { pulled: 0, pushed: 0, conflicts: 0, deleted: 0 };
    this.store.flushAll(); // всё набранное — сначала в базу
    const folder = await this.drive.ensureNotesFolder();
    await this.pull(folder, r);
    await this.pushDeletes(r);
    await this.push(folder, r);
    repo.kvSet(this.db, 'lastSyncAt', new Date().toISOString());
    return r;
  }

  // ---------- приём ----------
  private async pull(folder: string, r: SyncResult) {
    const token = repo.kvGet(this.db, 'pageToken');
    if (!token) {
      // Первый запуск: токен берём ДО полного списка, чтобы не потерять правки во время скачивания.
      const start = await this.drive.startPageToken();
      for (const f of await this.drive.listFolder(folder)) await this.applyRemote(f, r);
      repo.kvSet(this.db, 'pageToken', start);
      return;
    }
    let next = token;
    const { changes, newStartPageToken } = await this.drive.changes(next);
    for (const c of changes) {
      if (c.removed || c.file?.trashed) {
        const id = repo.findByDriveId(this.db, c.fileId);
        if (id) this.applyRemoteDelete(id, r);
        continue;
      }
      if (c.file && c.file.parentId === folder && c.file.name.endsWith('.md')) await this.applyRemote(c.file, r);
    }
    next = newStartPageToken;
    repo.kvSet(this.db, 'pageToken', next);
  }

  private async applyRemote(f: RemoteFile, r: SyncResult) {
    if (!f.name.endsWith('.md')) return;
    const localId = repo.findByDriveId(this.db, f.id);
    const meta = localId ? repo.getSyncMeta(this.db, localId) : null;
    if (meta && meta.driveVersion === f.version) return; // уже знаем эту версию
    let remote: Note;
    let raw: string;
    try {
      raw = await this.drive.download(f.id);
      remote = parseNote(raw);
    } catch {
      return; // чужой/битый файл — пропускаем, ничего не ломаем
    }
    // Drive вернул то же, что мы сами отправили последним (эхо своей записи или
    // смена версии без смены содержимого) — это не чужая правка, конфликта нет.
    if (localId && repo.kvGet(this.db, 'sent:' + localId) === raw) {
      repo.setSyncMeta(this.db, localId, { ...meta!, driveVersion: f.version });
      return;
    }
    const id = localId ?? remote.id;
    const local = this.store.get(id);
    const localMeta = repo.getSyncMeta(this.db, id);
    const localDirty = !!local && !!localMeta && local.rev !== localMeta.syncedRev;

    if (!local || !localDirty) {
      this.store.putRemote(remote);
      repo.kvSet(this.db, 'sent:' + remote.id, raw);
      repo.setSyncMeta(this.db, remote.id, { driveId: f.id, driveVersion: f.version, syncedRev: remote.rev });
      r.pulled++;
      return;
    }
    // Есть неотправленная правка и в Drive тоже что-то новое.
    if (sameContent(local, remote)) {
      repo.setSyncMeta(this.db, id, { driveId: f.id, driveVersion: f.version, syncedRev: local.rev });
      return;
    }
    r.conflicts++;
    const localWins = local.updated >= remote.updated;
    const loser = localWins ? remote : local;
    // Проигравшая версия — отдельной заметкой, ни один символ не теряется.
    this.store.createCopy(loser, `${loser.title || 'Без названия'} (конфликт)`);
    if (localWins) {
      // локальная остаётся грязной и уйдёт в Drive поверх этой версии
      repo.setSyncMeta(this.db, id, { driveId: f.id, driveVersion: f.version, syncedRev: localMeta!.syncedRev });
    } else {
      this.store.putRemote(remote);
      repo.setSyncMeta(this.db, id, { driveId: f.id, driveVersion: f.version, syncedRev: remote.rev });
    }
  }

  private applyRemoteDelete(id: string, r: SyncResult) {
    const local = this.store.get(id);
    const meta = repo.getSyncMeta(this.db, id);
    if (!local) return;
    if (meta && local.rev !== meta.syncedRev) {
      // правка побеждает удаление: заметка уйдёт в Drive новым файлом
      repo.setSyncMeta(this.db, id, { driveId: null, driveVersion: null, syncedRev: meta.syncedRev });
      return;
    }
    this.store.removeRemote(id);
    r.deleted++;
  }

  // ---------- отправка ----------
  private async pushDeletes(r: SyncResult) {
    for (const t of repo.listTombstones(this.db)) {
      await this.drive.trash(t.driveId).catch(() => {});
      repo.removeTombstone(this.db, t.id);
      r.deleted++;
    }
  }

  private async push(folder: string, r: SyncResult) {
    for (const id of repo.dirtyIds(this.db)) {
      const n = this.store.get(id);
      const meta = repo.getSyncMeta(this.db, id);
      if (!n || !meta) continue;
      if (!n.title.trim() && !n.body.trim()) continue; // пустые не отправляем
      let content = serializeNote(n);
      let f: RemoteFile;
      if (!meta.driveId) {
        f = await this.drive.create(folder, fileName(n.id), content);
      } else {
        const cur = await this.drive.getMeta(meta.driveId);
        if (!cur || cur.trashed) {
          f = await this.drive.create(folder, fileName(n.id), content);
        } else if (cur.version !== meta.driveVersion) {
          // кто-то успел поменять файл — разберёмся как с конфликтом и отправим победителя
          await this.applyRemote(cur, r);
          const after = this.store.get(id)!;
          const m2 = repo.getSyncMeta(this.db, id)!;
          if (after.rev === m2.syncedRev) continue; // победил Drive
          content = serializeNote(after);
          f = await this.drive.update(meta.driveId, content);
        } else {
          f = await this.drive.update(meta.driveId, content);
        }
      }
      // Пока шла отправка, заметку могли снова поправить — тогда она остаётся «грязной».
      repo.setSyncMeta(this.db, id, { driveId: f.id, driveVersion: f.version, syncedRev: n.rev });
      repo.kvSet(this.db, 'sent:' + id, content);
      r.pushed++;
    }
  }
}
