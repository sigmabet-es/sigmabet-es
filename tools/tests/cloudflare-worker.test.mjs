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

test('DGOJ rotation shares one persistent sequence and only commits a publication once', async () => {
  const values = new Map();
  let queue = Promise.resolve();
  const storage = {
    transaction(callback) {
      const current = queue.then(() => callback({ get: key => values.get(key), put: (key, value) => values.set(key, value) }));
      queue = current.catch(() => {});
      return current;
    },
  };
  const { DgojRotation } = await import('../../cloudflare/dgoj-rotation.mjs');
  let rotation = new DgojRotation({ storage });
  const request = async (id, commit) => {
    const response = await rotation.fetch(new Request('https://rotation.internal/', {
      method: 'POST', body: JSON.stringify({ id: id.repeat(64), commit }),
    }));
    return (await response.json()).index;
  };

  assert.equal(await request('a', false), 0);
  assert.equal(await request('b', false), 0);
  assert.deepEqual(await Promise.all([request('a', true), request('a', true), request('b', true)]), [0, 0, 1]);
  rotation = new DgojRotation({ storage });
  assert.equal(await request('c', false), 2);
  assert.equal(await request('c', true), 2);
  assert.equal(await request('d', true), 0);
  assert.equal(await request('b', true), 1);
});

test('DGOJ band occupies exactly one fifth of every final image', async (t) => {
  // Image se sustituye solo en este ensayo de geometría.
  const previous = globalThis.Image;
  globalThis.Image = class {
    set src(url) { this.naturalWidth = [4268,2346,4688,3532][url.match(/line-(\d)/)[1]]; this.naturalHeight = 180; }
    async decode() {}
  };
  t.after(() => { if (previous) globalThis.Image = previous; else delete globalThis.Image; });
  const { composeNotice } = await import('../../admin/aviso-dgoj/art.mjs');
  for (const [width, height] of [[1080, 1080], [1080, 1920], [1320, 781], [300, 240], [12000, 19000]]) {
    const rectangles = [];
    const canvas = {
      getContext: () => ({
        fillRect: (...args) => rectangles.push(args),
        drawImage() {},
        fillText() {},
        measureText(text) { return { width: text.length * Number.parseInt(this.font.split(' ')[1], 10) * .65 }; },
      }),
    };
    await composeNotice({ width, height }, 'a'.repeat(64), { canvas, index: 0 });
    assert.equal(canvas.height / 5, rectangles[1][3]);
    assert.equal(canvas.width, rectangles[1][2]);
    assert.equal(rectangles[2][0], 18);
  }
});

test('Web notices rotate publicly without changing the existing private artwork sequence', async () => {
  const values = new Map();
  const storage = {
    transaction: callback => callback({
      get: key => values.get(key),
      put: (key, value) => values.set(key, value),
    }),
  };
  const { DgojRotation } = await import('../../cloudflare/dgoj-rotation.mjs');
  const rotation = new DgojRotation({ storage });
  const origin = 'https://sigmabet.example';
  const env = {
    DGOJ_ROTATION: {
      idFromName: name => name,
      get: (name) => {
        assert.equal(name, 'web:editorial');
        return { fetch: url => rotation.fetch(new Request(url)) };
      },
    },
  };
  const request = (method, caller = origin) => worker.fetch(new Request(origin + '/api/juego-seguro/aviso', {
    method,
    headers: { Origin: caller },
  }), env);
  assert.equal((await request('GET')).status, 403);
  assert.equal((await request('POST', 'https://other.example')).status, 403);
  for (const index of [0, 1, 2, 0]) {
    const response = await request('POST');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { index });
  }
  assert.equal(values.has('next'), false);
});

test('All official web notices meet the 20% area target at the requested viewport sizes', async () => {
  const { gaming, warningSize } = await import('../../assets/js/responsible-gaming.mjs');
  const sizes = [[320, 568], [360, 800], [375, 812], [390, 844], [430, 932], [768, 1024],
    [1024, 768], [1366, 768], [1440, 900], [1920, 1080], [844, 390], [568, 320]];
  for (const [width, height] of sizes) {
    for (const model of gaming.messages) {
      const ratio = model.height / model.width;
      const imageWidth = warningSize(width, height, ratio);
      assert.ok(imageWidth ** 2 * ratio >= width * height * gaming.minimumArea, `${model.file} at ${width}×${height}`);
      assert.ok(imageWidth * ratio + 62 <= height - 16);
    }
  }
});

test('No se exporta una imagen sin aviso, ni una asignación incorrecta', async () => {
  const {composeNotice, finalizeNotice} = await import('../../admin/aviso-dgoj/art.mjs');
  const canvas = { getContext: () => ({ fillRect() {}, drawImage() {} }) };
  await assert.rejects(composeNotice({width:1080,height:1080}, 'demo', {canvas,index:3}), /desconocido/);
  await assert.rejects(finalizeNotice(canvas), /no tiene un aviso/);
});
