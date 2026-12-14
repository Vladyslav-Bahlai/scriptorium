// Интерфейс к Google Drive, который нужен синхронизации. Реальная реализация — drive-rest.ts,
// в тестах — фейковый Drive в памяти (tests/fake-drive.ts).
export type RemoteFile = { id: string; name: string; version: string; trashed?: boolean; parentId?: string };

export type Change = { fileId: string; removed: boolean; file?: RemoteFile };

export interface DriveApi {
  /** Папка Scriptorium/notes; создаёт, если её нет. */
  ensureNotesFolder(): Promise<string>;
  listFolder(folderId: string): Promise<RemoteFile[]>;
  getMeta(fileId: string): Promise<RemoteFile | null>;
  download(fileId: string): Promise<string>;
  create(folderId: string, name: string, content: string): Promise<RemoteFile>;
  update(fileId: string, content: string): Promise<RemoteFile>;
  trash(fileId: string): Promise<void>;
  startPageToken(): Promise<string>;
  changes(pageToken: string): Promise<{ changes: Change[]; newStartPageToken: string }>;
}

export class AuthError extends Error {}
