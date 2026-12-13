// Спайк этапа 0: проверяем, видит ли сервер (Web-клиент Google) файл spike.md,
// который создало мобильное приложение (Android/iOS-клиент того же проекта) со скоупом drive.file.
// Это не MCP-сервер ещё — только проверка доступа. Запуск локально: npm run dev, открыть http://localhost:8787

interface Env { GOOGLE_CLIENT_ID: string; GOOGLE_CLIENT_SECRET: string }

const SCOPE = 'openid email https://www.googleapis.com/auth/drive.file';

const page = (body: string) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><title>Scriptorium — спайк сервера</title>
<body style="font:16px Georgia,serif;background:#f8f2e6;color:#2c2433;max-width:720px;margin:40px auto;padding:0 20px">
<h1 style="font-style:italic;color:#5a3d2b">Scriptorium · проверка сервера</h1>${body}</body>`,
    { headers: { 'content-type': 'text/html; charset=utf-8' } },
  );

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const redirect = `${url.origin}/callback`;

    if (url.pathname === '/') {
      return page(`<p>Сначала в приложении на телефоне нажмите «Войти и записать» — появится <code>Scriptorium/spike.md</code>.</p>
<p><a href="/login" style="color:#7b2d3b">Войти через Google и прочитать spike.md</a></p>`);
    }

    if (url.pathname === '/login') {
      const p = new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirect, response_type: 'code',
        scope: SCOPE, access_type: 'offline', prompt: 'consent',
      });
      return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${p}`, 302);
    }

    if (url.pathname === '/callback') {
      const code = url.searchParams.get('code');
      if (!code) return page(`<p>Нет кода: ${esc(url.search)}</p>`);
      const tok = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
          redirect_uri: redirect, grant_type: 'authorization_code',
        }),
      }).then((r) => r.json() as Promise<{ access_token?: string; refresh_token?: string; error?: string }>);
      if (!tok.access_token) return page(`<p>Ошибка токена: ${esc(JSON.stringify(tok))}</p>`);

      const auth = { Authorization: `Bearer ${tok.access_token}` };
      const q = encodeURIComponent("name='spike.md' and trashed=false");
      const list = (await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)`, { headers: auth })
        .then((r) => r.json())) as { files?: { id: string; name: string; modifiedTime: string }[] };
      const files = list.files ?? [];
      if (!files.length) {
        return page(`<p style="color:#b3261e"><b>Файл не виден.</b> Значит, drive.file не делится между клиентами — нужен запасной путь из плана.</p>
<p>refresh token получен: ${tok.refresh_token ? 'да' : 'нет'}</p><pre>${esc(JSON.stringify(list, null, 2))}</pre>`);
      }
      const text = await fetch(`https://www.googleapis.com/drive/v3/files/${files[0].id}?alt=media`, { headers: auth }).then((r) => r.text());
      return page(`<p style="color:#2e7d4f"><b>Работает:</b> сервер видит файл, созданный приложением.</p>
<p>refresh token получен: ${tok.refresh_token ? 'да' : 'нет'} · изменён ${esc(files[0].modifiedTime)}</p>
<pre style="background:#fffdf8;border:1px solid #d9b86a;padding:12px;white-space:pre-wrap">${esc(text)}</pre>`);
    }
    return new Response('not found', { status: 404 });
  },
};
