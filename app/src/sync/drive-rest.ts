// Настоящий Google Drive (REST v3, без тяжёлых SDK). Папки: Scriptorium/notes.
import { AuthError, type Change, type DriveApi, type RemoteFile } from './drive-api';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const FIELDS = 'id,name,version,trashed,parents';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
export const ROOT_NAME = 'Scriptorium';

type Raw = { id: string; name: string; version: string; trashed?: boolean; parents?: string[] };
const pub = (f: Raw): RemoteFile => ({ id: f.id, name: f.name, version: String(f.version), trashed: f.trashed, parentId: f.parents?.[0] });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function restDrive(getToken: () => Promise<string>): DriveApi {
  let notesFolder: string | null = null;

  async function call(url: string, init: RequestInit = {}, raw = false, attempt = 0): Promise<any> {
    const token = await getToken();
    const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers || {}) } });
    if (res.status === 401) throw new AuthError('Google: нужно войти заново');
    if ((res.status === 429 || res.status === 403 || res.status >= 500) && attempt < 4) {
      const body = await res.text();
      if (res.status !== 403 || /rate|quota|limit/i.test(body)) {
        await sleep(500 * 2 ** attempt + Math.random() * 300);
        return call(url, init, raw, attempt + 1);
      }
      throw new Error(`Drive ${res.status}: ${body.slice(0, 200)}`);
    }
    if (!res.ok) throw new Error(`Drive ${res.status}: ${(await res.text()).slice(0, 200)}`);
    if (raw) return res.text();
    const t = await res.text();
    return t ? JSON.parse(t) : {};
  }
  const q = encodeURIComponent;

  async function findOrCreate(name: string, parent: string): Promise<string> {
    const query = `name='${name}' and mimeType='${FOLDER_MIME}' and trashed=false and '${parent}' in parents`;
    const r = await call(`${API}/files?q=${q(query)}&fields=files(id)`);
    if (r.files?.length) return r.files[0].id;
    const c = await call(`${API}/files?fields=id`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parent] }),
    });
    return c.id;
  }

  function multipart(meta: object, content: string) {
    const b = 'scriptorium' + Math.random().toString(36).slice(2);
    return {
      headers: { 'Content-Type': `multipart/related; boundary=${b}` },
      body: `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: text/markdown; charset=UTF-8\r\n\r\n${content}\r\n--${b}--`,
    };
  }

  return {
    async ensureNotesFolder() {
      if (notesFolder) return notesFolder;
      const root = await findOrCreate(ROOT_NAME, 'root');
      notesFolder = await findOrCreate('notes', root);
      return notesFolder;
    },
    async listFolder(folder) {
      const out: RemoteFile[] = [];
      let page: string | undefined;
      do {
        const r = await call(`${API}/files?q=${q(`'${folder}' in parents and trashed=false`)}&pageSize=1000&fields=nextPageToken,files(${FIELDS})${page ? `&pageToken=${q(page)}` : ''}`);
        out.push(...(r.files ?? []).map(pub));
        page = r.nextPageToken;
      } while (page);
      return out;
    },
    async getMeta(id) {
      try {
        return pub(await call(`${API}/files/${id}?fields=${FIELDS}`));
      } catch (e) {
        if (String(e).includes('Drive 404')) return null;
        throw e;
      }
    },
    download: (id) => call(`${API}/files/${id}?alt=media`, {}, true),
    async create(folder, name, content) {
      const m = multipart({ name, parents: [folder], mimeType: 'text/markdown' }, content);
      return pub(await call(`${UPLOAD}/files?uploadType=multipart&fields=${FIELDS}`, { method: 'POST', ...m }));
    },
    async update(id, content) {
      return pub(await call(`${UPLOAD}/files/${id}?uploadType=media&fields=${FIELDS}`, {
        method: 'PATCH', headers: { 'Content-Type': 'text/markdown; charset=UTF-8' }, body: content,
      }));
    },
    async trash(id) {
      await call(`${API}/files/${id}?fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) });
    },
    async startPageToken() {
      return (await call(`${API}/changes/startPageToken`)).startPageToken;
    },
    async changes(token) {
      const changes: Change[] = [];
      let page = token;
      let newStart = token;
      for (;;) {
        const r = await call(`${API}/changes?pageToken=${q(page)}&pageSize=1000&fields=nextPageToken,newStartPageToken,changes(fileId,removed,file(${FIELDS}))`);
        for (const c of r.changes ?? []) changes.push({ fileId: c.fileId, removed: !!c.removed, file: c.file ? pub(c.file) : undefined });
        if (r.nextPageToken) page = r.nextPageToken;
        else { newStart = r.newStartPageToken; break; }
      }
      return { changes, newStartPageToken: newStart };
    },
  };
}
