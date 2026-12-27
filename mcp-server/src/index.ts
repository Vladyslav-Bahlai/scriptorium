// Scriptorium MCP (мини-версия для проверки): Claude ↔ этот сервер ↔ Google Drive пользователя.
// Сервер — OAuth-провайдер для Claude; самого пользователя он узнаёт через вход Google (scope drive.file).
import OAuthProvider, { type AuthRequest, type ConsentDescription } from '@cloudflare/workers-oauth-provider';
import { createMcpHandler } from 'agents/mcp';
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import * as drive from './drive';
import { newNote, parseNote, serializeNote, type Note } from './note-format';
import { previewText } from './blocks';

export interface Env {
  OAUTH_KV: KVNamespace;
  OAUTH_PROVIDER: any;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  ALLOWED_EMAILS: string; // через запятую
  PUBLIC_URL: string; // https://scriptorium-mcp.<аккаунт>.workers.dev
}
type Props = { email: string; googleRefresh: string };

const text = (t: string) => ({ content: [{ type: 'text' as const, text: t }] });

function buildServer(env: Env, props: Props) {
  const server = new McpServer({ name: 'scriptorium', version: '0.0.1' });
  const token = () => drive.googleAccessToken(env, props.googleRefresh);

  const ULID = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const ulid = () => { let t = Date.now(), o = ''; for (let i = 0; i < 10; i++) { o = ULID[t % 32] + o; t = Math.floor(t / 32); } for (let i = 0; i < 16; i++) o += ULID[Math.floor(Math.random() * 32)]; return o; };
  async function load(t: string, folder: string) {
    const files = await drive.listFiles(t, folder);
    const out: { file: drive.FileInfo; note: Note }[] = [];
    await Promise.all(files.filter((f) => f.name.endsWith('.md')).map(async (f) => {
      try { out.push({ file: f, note: parseNote(await drive.readFile(t, f.id)) }); } catch { /* чужой файл */ }
    }));
    return out.filter((x) => !x.note.trashed && !x.note.locked).sort((a, b) => b.note.updated.localeCompare(a.note.updated));
  }
  async function byId(t: string, id: string) {
    const folder = await drive.notesFolder(t);
    const hit = (await drive.listFiles(t, folder)).find((f) => f.name === `${id}.md`);
    if (!hit) throw new Error('Заметка не найдена: ' + id);
    const note = parseNote(await drive.readFile(t, hit.id));
    if (note.locked) throw new Error('Заметка скрыта');
    return { folder, file: hit, note };
  }
  const show = (n: Note) => `# ${n.title || 'Без названия'}\nid: ${n.id} · изменена ${n.updated}${n.pinned ? ' · закреплена' : ''}\n\n${n.body}`;

  server.registerTool('list_notes', {
    title: 'Список заметок',
    description: 'Заметки Scriptorium пользователя (новые сверху): id, заголовок, первая строка. Можно отфильтровать по словам (регистр и ё/е не важны). Скрытые заметки не показываются.',
    inputSchema: z.object({ query: z.string().optional().describe('слова для поиска по заголовку и тексту'), limit: z.number().optional() }),
    annotations: { readOnlyHint: true },
  }, async ({ query, limit }) => {
    const t = await token();
    let list = await load(t, await drive.notesFolder(t));
    const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
    if (query) list = list.filter((x) => norm(query).split(/\s+/).every((w) => norm(x.note.title + '\n' + x.note.body).includes(w)));
    list = list.slice(0, limit ?? 30);
    if (!list.length) return text('Заметок не найдено.');
    return text(list.map(({ note: n }) => `${n.id} · ${n.title || '(без названия)'} — ${previewText(n.body, 1).slice(0, 80)}`).join('\n'));
  });

  server.registerTool('read_note', {
    title: 'Прочитать заметку',
    description: 'Полный текст заметки по id (из list_notes). Чек-лист: строки «- [ ]» / «- [x]».',
    inputSchema: z.object({ id: z.string() }),
    annotations: { readOnlyHint: true },
  }, async ({ id }) => text(show((await byId(await token(), id)).note)));

  server.registerTool('write_note', {
    title: 'Записать заметку',
    description: 'Без id — создаёт новую заметку. С id — заменяет заголовок и/или текст существующей (цвет, закрепление, категория сохраняются). Текст — Markdown, чек-лист строками «- [ ] пункт».',
    inputSchema: z.object({
      title: z.string().optional(),
      text: z.string().optional().describe('новый текст целиком'),
      append: z.string().optional().describe('дописать в конец (вместо text)'),
      id: z.string().optional(),
    }),
    annotations: { readOnlyHint: false, destructiveHint: true },
  }, async ({ title, text: body, append, id }) => {
    const t = await token();
    const now = new Date().toISOString();
    if (!id) {
      const folder = await drive.notesFolder(t);
      const n = newNote(ulid(), now, 'mcp', { title: title ?? '', body: body ?? append ?? '' });
      await drive.writeFile(t, folder, `${n.id}.md`, serializeNote(n));
      return text(`Создана заметка «${n.title || 'без названия'}» (id ${n.id}).`);
    }
    const { folder, file, note } = await byId(t, id);
    const next: Note = {
      ...note,
      title: title ?? note.title,
      body: append ? note.body.replace(/\s*$/, '') + '\n' + append : body ?? note.body,
      updated: now, updatedBy: 'mcp', rev: note.rev + 1,
    };
    await drive.writeFile(t, folder, file.name, serializeNote(next), file.id);
    return text(`Заметка «${next.title || 'без названия'}» обновлена.`);
  });
  return server;
}

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function page(title: string, inner: string) {
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<body style="margin:0;background:#F8F2E6;font:16px Georgia,serif;color:#2C2433">
<div style="background:#3E2A1E;border-bottom:1px solid #B48A2C;padding:18px 22px;color:#D9B86A;font-style:italic;font-size:28px">Scriptorium</div>
<div style="max-width:460px;margin:24px auto;padding:4px;border:1px solid #E8D9B5;border-radius:7px">
<div style="background:#FFFDF8;border:1px solid #D9B86A;border-radius:5px;padding:20px">${inner}</div></div></body>`;
}

function consentPage(d: ConsentDescription, handle: string) {
  return page('Доступ к заметкам', `
<h2 style="margin:0 0 10px;font-size:26px">❦ Доступ к заметкам</h2>
<p><b>${esc(d.clientName)}</b> просит доступ к вашим заметкам Scriptorium.</p>
<p style="color:#6C6170;font-size:14px">${d.clientDomain ? `Издатель: <b>${esc(d.clientDomain)}</b>.` : 'Приложение зарегистрировалось само; имя не проверено.'}
Доступ будет передан на <b>${esc(d.redirectHost)}</b>.</p>
${d.redirectIsLoopback ? '<p style="color:#7B2D3B"><b>Доступ уйдёт программе на этом компьютере.</b> Продолжайте, только если вы сами только что начали вход.</p>' : ''}
<p style="color:#6C6170;font-size:14px">Дальше Google спросит, можно ли дать доступ к файлам Scriptorium в вашем Google Drive.</p>
<form method="post">
<input type="hidden" name="handle" value="${esc(handle)}">
<button name="decision" value="approve" style="background:#3E2A1E;color:#F0DCA8;border:1px solid #B48A2C;border-radius:6px;padding:10px 18px;font:16px Georgia">Разрешить</button>
<button name="decision" value="deny" style="background:#FFFDF8;border:1px solid #E6D9BD;border-radius:6px;padding:10px 18px;font:16px Georgia;margin-left:8px">Отказать</button>
</form>`);
}

const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const s256 = async (v: string) => b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));

const PRIVACY = `
<h2 style="margin:0 0 10px;font-size:26px">❦ Политика конфиденциальности</h2>
<p>Scriptorium — личное некоммерческое приложение для заметок. Пользоваться сервером могут только аккаунты, которые добавил его владелец.</p>
<p><b>Что доступно.</b> Адрес почты Google и только те файлы Google Drive, которые создал сам Scriptorium (доступ <code>drive.file</code>). Остальные файлы Drive ему недоступны.</p>
<p><b>Где хранятся заметки.</b> В Google Drive пользователя и в приложении на его телефоне. Сервер читает и записывает их по запросу и у себя не хранит.</p>
<p><b>Что хранит сервер.</b> Адрес почты и ключ доступа Google в зашифрованном виде (Cloudflare), чтобы не просить вход каждый раз.</p>
<p><b>Кому передаются данные.</b> Текст заметок получает Claude (Anthropic), когда пользователь сам подключил к нему Scriptorium. Рекламы, аналитики и продажи данных нет.</p>
<p><b>Как отозвать доступ.</b> Отключить коннектор в Claude и удалить Scriptorium на странице <a href="https://myaccount.google.com/connections">подключений аккаунта Google</a>. Заметки останутся в Google Drive.</p>
<p><b>Связь.</b> Адрес разработчика указан в окне входа Google.</p>
<p style="color:#6C6170;font-size:14px"><b>In English:</b> Scriptorium is a private, non-commercial notes app. It accesses your Google email address and only the Drive files it created itself. Notes stay in your own Google Drive; the server does not keep them. It stores your email and an encrypted Google token. Note text is passed to Claude (Anthropic) only if you connect it. No ads, analytics or sale of data. You can revoke access in your Google account at any time.</p>
<p style="color:#6C6170;font-size:14px">27 декабря 2026</p>`;

const authHandler = {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const oauth = env.OAUTH_PROVIDER;
    if (url.pathname === '/authorize' && req.method === 'GET') {
      const request: AuthRequest = await oauth.parseAuthRequest(req);
      const details = await oauth.describeConsent(request);
      const consent = await oauth.beginConsent(request);
      consent.headers.set('Content-Type', 'text/html; charset=utf-8');
      return new Response(consentPage(details, consent.handle), { headers: consent.headers });
    }
    if (url.pathname === '/authorize' && req.method === 'POST') {
      const form = await req.formData();
      const handle = String(form.get('handle'));
      if (form.get('decision') !== 'approve') {
        const denied = await oauth.denyConsent(req, handle);
        return new Response(null, { status: 302, headers: denied.headers });
      }
      const approved = await oauth.approveConsent(req, handle);
      const verifier = crypto.randomUUID() + crypto.randomUUID();
      const { state, headers } = await oauth.beginUpstream(approved.request, { data: { verifier }, headers: approved.headers });
      const g = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      g.search = new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID, redirect_uri: `${url.origin}/callback`, response_type: 'code',
        scope: 'openid email https://www.googleapis.com/auth/drive.file', access_type: 'offline', prompt: 'consent',
        state, code_challenge: await s256(verifier), code_challenge_method: 'S256',
      }).toString();
      headers.set('Location', g.toString());
      return new Response(null, { status: 302, headers });
    }
    if (url.pathname === '/callback') {
      const { request: original, data, headers } = await oauth.finishUpstream(req);
      const code = url.searchParams.get('code');
      if (!code) return new Response(page('Вход отменён', '<p>Вход через Google отменён.</p>'), { status: 400, headers: { 'content-type': 'text/html; charset=utf-8' } });
      const tok = (await (await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: `${url.origin}/callback`, grant_type: 'authorization_code', code_verifier: data.verifier }),
      })).json()) as { access_token?: string; refresh_token?: string; id_token?: string };
      if (!tok.access_token || !tok.refresh_token) return new Response(page('Ошибка', '<p>Google не выдал доступ. Попробуйте ещё раз.</p>'), { status: 400, headers: { 'content-type': 'text/html; charset=utf-8' } });
      const info = (await (await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${tok.access_token}` } })).json()) as { email?: string };
      const email = (info.email ?? '').toLowerCase();
      const allowed = env.ALLOWED_EMAILS.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      if (!allowed.includes(email)) return new Response(page('Нет доступа', `<p>Аккаунт ${esc(email)} не в списке разрешённых.</p>`), { status: 403, headers: { 'content-type': 'text/html; charset=utf-8' } });
      const { redirectTo } = await oauth.completeAuthorization({
        request: original, userId: encodeURIComponent(email), metadata: { email }, scope: original.scope,
        props: { email, googleRefresh: tok.refresh_token } satisfies Props,
      });
      headers.set('Location', redirectTo);
      return new Response(null, { status: 302, headers });
    }
    if (url.pathname === '/') return new Response(page('Scriptorium MCP', '<p>Сервер заметок Scriptorium для Claude. Адрес коннектора: <code>' + esc(url.origin) + '/mcp</code></p><p><a href="/privacy">Политика конфиденциальности</a></p>'), { headers: { 'content-type': 'text/html; charset=utf-8' } });
    if (url.pathname === '/privacy') return new Response(page('Scriptorium — политика конфиденциальности', PRIVACY), { headers: { 'content-type': 'text/html; charset=utf-8' } });
    return new Response('Not found', { status: 404 });
  },
};

const apiHandler = {
  async fetch(req: Request, env: Env, ctx: ExecutionContext & { props: Props }) {
    const handler = createMcpHandler(() => buildServer(env, ctx.props), { route: '/mcp' });
    return handler(req, env, ctx);
  },
};

let provider: OAuthProvider<Env> | null = null;

export default {
  fetch(req: Request, env: Env, ctx: ExecutionContext) {
    // Адрес сервера известен только после деплоя — берём его из переменной PUBLIC_URL.
    provider ??= new OAuthProvider<Env>({
      apiRoute: '/mcp',
      apiHandler: apiHandler as any,
      defaultHandler: authHandler as any,
      authorizeEndpoint: '/authorize',
      tokenEndpoint: '/token',
      clientRegistrationEndpoint: '/register',
      clientIdMetadataDocumentEnabled: true,
      scopesSupported: ['notes', 'offline_access'],
      resourceMetadata: { resource: `${env.PUBLIC_URL}/mcp`, authorization_servers: [env.PUBLIC_URL] },
    });
    return provider.fetch(req, env, ctx);
  },
};
