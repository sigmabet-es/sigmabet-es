import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../../cloudflare/worker.mjs';

test('Cloudflare protects private files and signs in only the configured GitHub admin', async (t) => {
  const origin = 'https://sigmabet.sigmabet-com.workers.dev';
  const env = {
    GITHUB_CLIENT_ID: 'test-client',
    GITHUB_CLIENT_SECRET: 'test-secret',
    GITHUB_ADMIN_LOGIN: 'sigmabet-es',
    ASSETS: { fetch: async () => new Response('asset') },
  };
  let login = 'unlisted-user';
  t.mock.method(globalThis, 'fetch', async (input) => {
    switch (String(input)) {
      case 'https://github.com/login/oauth/access_token': return Response.json({ access_token: 'test-oauth-token' });
      case 'https://api.github.com/user': return Response.json({ login });
      default: return new Response('Fecha,Competición,Apuesta\n');
    }
  });
  const hit = (path, init) => worker.fetch(new Request(origin + path, init), env);
  assert.equal((await hit('/')).status, 200);
  assert.deepEqual((await (await hit('/api/registro')).json()).rows, []);
  assert.equal((await hit('/api/registro', { method: 'POST' })).status, 405);
  assert.match(await (await hit('/admin/')).text(), /Entrar con GitHub/);
  const privatePath = '/admin/data/history.json';
  for (const path of [privatePath, '/%61dmin/data/history.json', '/admin/decap/']) {
    assert.equal((await hit(path)).status, 403, path);
  }

  const start = await hit('/admin/auth/login');
  const oauthCookie = start.headers.getSetCookie()[0].split(';')[0];
  const params = new URL(start.headers.get('Location')).searchParams;
  const state = params.get('state');
  assert.equal(params.get('code_challenge_method'), 'S256');
  const callback = (selectedState) => hit('/admin/auth/callback?code=fake&state=' + selectedState, {
    headers: { Cookie: oauthCookie },
  });
  assert.equal((await callback('invalid')).status, 403);
  assert.equal((await callback(state)).status, 403);
  login = env.GITHUB_ADMIN_LOGIN;
  const completed = await callback(state);
  assert.equal(completed.status, 303);
  const session = completed.headers.getSetCookie().find((value) => value.startsWith('sigma_github=')).split(';')[0];
  const allowed = await hit(privatePath, { headers: { Cookie: session } });
  assert.equal(allowed.status, 200);
  assert.match(allowed.headers.get('cache-control'), /no-store/);
  assert.equal((await hit(privatePath, { headers: { Cookie: session.replace(/\d/, '9') } })).status, 403);
  const decap = await hit('/admin/auth/decap', { headers: { Cookie: session } });
  assert.equal(new URL(decap.headers.get('Location')).searchParams.get('scope'), 'public_repo');
  assert.equal((await hit('/admin/auth/logout', { method: 'POST', headers: { Origin: 'https://other.example' } })).status, 403);
  const logout = await hit('/admin/auth/logout', { method: 'POST', headers: { Origin: origin } });
  assert.match(logout.headers.get('Set-Cookie'), /Max-Age=0/);
});
