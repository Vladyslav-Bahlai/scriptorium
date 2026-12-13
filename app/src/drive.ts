// Минимальный клиент Google Drive REST v3 для спайка: папка «Scriptorium» и файл spike.md в ней.
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
export const FOLDER_NAME = 'Scriptorium';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

async function call<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers || {}) } });
  const body = await res.text();
  if (!res.ok) throw new Error(`Drive ${res.status}: ${body.slice(0, 300)}`);
  return (body ? JSON.parse(body) : {}) as T;
}

const q = (s: string) => encodeURIComponent(s);

export async function findOrCreateFolder(token: string): Promise<string> {
  const query = `name='${FOLDER_NAME}' and mimeType='${FOLDER_MIME}' and trashed=false and 'root' in parents`;
  const found = await call<{ files: { id: string }[] }>(token, `${API}/files?q=${q(query)}&fields=files(id)`);
  if (found.files.length) return found.files[0].id;
  const created = await call<{ id: string }>(token, `${API}/files?fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_MIME, parents: ['root'] }),
  });
  return created.id;
}

/** Создаёт или перезаписывает spike.md в папке. Возвращает id файла. */
export async function writeSpikeFile(token: string, folderId: string, text: string): Promise<string> {
  const query = `name='spike.md' and '${folderId}' in parents and trashed=false`;
  const found = await call<{ files: { id: string }[] }>(token, `${API}/files?q=${q(query)}&fields=files(id)`);
  const boundary = 'scriptorium' + Date.now();
  const meta = found.files.length ? {} : { name: 'spike.md', parents: [folderId], mimeType: 'text/markdown' };
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${boundary}\r\nContent-Type: text/markdown; charset=UTF-8\r\n\r\n${text}\r\n--${boundary}--`;
  const url = found.files.length
    ? `${UPLOAD}/files/${found.files[0].id}?uploadType=multipart&fields=id`
    : `${UPLOAD}/files?uploadType=multipart&fields=id`;
  const res = await call<{ id: string }>(token, url, {
    method: found.files.length ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  return res.id;
}
