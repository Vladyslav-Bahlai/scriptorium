// Google Drive: папка «Scriptorium» в корне, заметки — файлы .md в ней.
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
export const FOLDER = 'Scriptorium';

export async function googleAccessToken(env: { GOOGLE_CLIENT_ID: string; GOOGLE_CLIENT_SECRET: string }, refresh: string): Promise<string> {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: refresh, grant_type: 'refresh_token' }),
  });
  const j = (await r.json()) as { access_token?: string; error?: string };
  // invalid_grant = Google отозвал или просрочил вход; повтор не поможет, нужен новый вход.
  if (j.error === 'invalid_grant') throw new Error('Вход в Google закончился. Заметки целы, ничего не записано. Нужно отключить и заново подключить коннектор Scriptorium в настройках Claude и войти в Google.');
  if (!j.access_token) throw new Error('Google: ' + (j.error ?? r.status));
  return j.access_token;
}

async function call<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers || {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`Drive ${res.status}: ${text.slice(0, 200)}`);
  return (text ? JSON.parse(text) : {}) as T;
}
const q = encodeURIComponent;

export async function folderId(token: string): Promise<string | null> {
  const r = await call<{ files: { id: string }[] }>(token, `${API}/files?q=${q(`name='${FOLDER}' and mimeType='application/vnd.google-apps.folder' and trashed=false`)}&fields=files(id)`);
  return r.files[0]?.id ?? null;
}

async function findOrCreate(token: string, name: string, parent: string): Promise<string> {
  const r = await call<{ files: { id: string }[] }>(token, `${API}/files?q=${q(`name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${parent}' in parents`)}&fields=files(id)`);
  if (r.files[0]) return r.files[0].id;
  const c = await call<{ id: string }>(token, `${API}/files?fields=id`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: [parent] }),
  });
  return c.id;
}

/** Папка заметок: Scriptorium/notes — та же, что у приложения. */
export async function notesFolder(token: string): Promise<string> {
  return findOrCreate(token, 'notes', await findOrCreate(token, FOLDER, 'root'));
}

export type FileInfo = { id: string; name: string; modifiedTime: string };

export async function listFiles(token: string, folder: string): Promise<FileInfo[]> {
  const r = await call<{ files: FileInfo[] }>(token, `${API}/files?q=${q(`'${folder}' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'`)}&orderBy=modifiedTime desc&pageSize=1000&fields=files(id,name,modifiedTime)`);
  return r.files;
}

export async function readFile(token: string, id: string): Promise<string> {
  const res = await fetch(`${API}/files/${id}?alt=media`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Drive ${res.status}: файл не найден или недоступен`);
  return res.text();
}

/** Создать новый файл или перезаписать существующий (по id). */
export async function writeFile(token: string, folder: string, name: string, text: string, id?: string): Promise<FileInfo> {
  const b = 'scriptorium' + crypto.randomUUID();
  const meta = id ? {} : { name, parents: [folder], mimeType: 'text/markdown' };
  const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: text/markdown; charset=UTF-8\r\n\r\n${text}\r\n--${b}--`;
  return call<FileInfo>(token, `${UPLOAD}/files${id ? '/' + id : ''}?uploadType=multipart&fields=id,name,modifiedTime`, {
    method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body,
  });
}
