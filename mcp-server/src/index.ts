// Scriptorium MCP (мини-версия для проверки): Claude ↔ этот сервер ↔ Google Drive пользователя.
// Сервер — OAuth-провайдер для Claude; самого пользователя он узнаёт через вход Google (scope drive.file).
import OAuthProvider, { type AuthRequest, type ConsentDescription } from '@cloudflare/workers-oauth-provider';
import { createMcpHandler } from 'agents/mcp';
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import * as drive from './drive';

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

  server.registerTool('list_notes', {
    title: 'Список заметок',
    description: 'Список заметок Scriptorium (файлы в папке Scriptorium на Google Drive пользователя): id, имя файла, дата изменения. Новые сверху.',
    inputSchema: z.object({}),
    annotations: { readOnlyHint: true },
  }, async () => {
    const t = await token();
    const f = await drive.folderId(t);
    if (!f) return text('Папки Scriptorium в Google Drive пока нет.');
    const files = await drive.listFiles(t, f);
    return text(files.length ? files.map((x) => `${x.id}  ${x.name}  (${x.modifiedTime})`).join('\n') : 'Заметок нет.');
  });

  server.registerTool('read_note', {
    title: 'Прочитать заметку',
    description: 'Полный текст заметки по id (id — из list_notes).',
    inputSchema: z.object({ id: z.string().describe('id файла из list_notes') }),
    annotations: { readOnlyHint: true },
  }, async ({ id }) => text(await drive.readFile(await token(), id)));

  server.registerTool('write_note', {
    title: 'Записать заметку',
    description: 'Создаёт новую заметку (если id не указан) или полностью перезаписывает существующую. Пишется файл .md в папку Scriptorium на Google Drive.',
    inputSchema: z.object({
      title: z.string().describe('Заголовок; станет именем файла для новой заметки'),
      text: z.string().describe('Текст заметки (Markdown, чек-лист: строки «- [ ] пункт»)'),
      id: z.string().optional().describe('id существующей заметки, чтобы перезаписать её'),
    }),
    annotations: { readOnlyHint: false, destructiveHint: true },
  }, async ({ title, text: body, id }) => {
    const t = await token();
    const f = await drive.ensureFolder(t);
    const r = await drive.writeFile(t, f, `${title.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Заметка'}.md`, `# ${title}\n\n${body}\n`, id);
    return text(`Готово: ${r.name} (id ${r.id})`);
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
    if (url.pathname === '/') return new Response(page('Scriptorium MCP', '<p>Сервер заметок Scriptorium для Claude. Адрес коннектора: <code>' + esc(url.origin) + '/mcp</code></p>'), { headers: { 'content-type': 'text/html; charset=utf-8' } });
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
