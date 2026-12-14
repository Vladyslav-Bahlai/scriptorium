// Фейковый Google Drive в памяти: версии файлов и журнал изменений как у настоящего.
import type { Change, DriveApi, RemoteFile } from '../src/sync/drive-api';

type F = RemoteFile & { content: string };

export class FakeDriveServer {
  files = new Map<string, F>();
  log: Change[] = [];
  seq = 0;
  folder = 'notes-folder';
  failNext = 0;
  private bump(f: F) {
    f.version = String(++this.seq);
    this.log.push({ fileId: f.id, removed: false, file: { ...f } });
  }
  put(name: string, content: string, id = 'f' + ++this.seq): F {
    const f: F = { id, name, version: '0', content, parentId: this.folder };
    this.files.set(id, f);
    this.bump(f);
    return f;
  }
  edit(id: string, content: string) {
    const f = this.files.get(id)!;
    f.content = content;
    this.bump(f);
  }
  byName(name: string) {
    return [...this.files.values()].find((f) => f.name === name && !f.trashed);
  }
  client(): DriveApi {
    const S = this;
    const maybeFail = () => {
      if (S.failNext > 0) { S.failNext--; throw new Error('network'); }
    };
    const pub = (f: F): RemoteFile => ({ id: f.id, name: f.name, version: f.version, trashed: f.trashed, parentId: f.parentId });
    return {
      async ensureNotesFolder() { maybeFail(); return S.folder; },
      async listFolder() { maybeFail(); return [...S.files.values()].filter((f) => !f.trashed).map(pub); },
      async getMeta(id) { maybeFail(); const f = S.files.get(id); return f ? pub(f) : null; },
      async download(id) { maybeFail(); return S.files.get(id)!.content; },
      async create(folder, name, content) { maybeFail(); return pub(S.put(name, content)); },
      async update(id, content) { maybeFail(); S.edit(id, content); return pub(S.files.get(id)!); },
      async trash(id) { maybeFail(); const f = S.files.get(id)!; f.trashed = true; S.bump(f); },
      async startPageToken() { maybeFail(); return String(S.log.length); },
      async changes(token) {
        maybeFail();
        return { changes: S.log.slice(Number(token)), newStartPageToken: String(S.log.length) };
      },
    };
  }
}
