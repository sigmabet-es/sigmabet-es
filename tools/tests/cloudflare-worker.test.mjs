import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../../cloudflare/worker.mjs';

test('Cloudflare serves the registry and requires an Access token for private assets', async (t) => {
  const issuer = 'https://test.cloudflareaccess.com';
  const audience = 'application-audience';
  const algorithm = 'RSASSA-PKCS1-v1_5';
  const keyPair = await crypto.subtle.generateKey({
    name: algorithm, hash: 'SHA-256', modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
  }, true, ['sign', 'verify']);
  const jwk = { ...await crypto.subtle.exportKey('jwk', keyPair.publicKey), kid: 'test-key' };

  t.mock.method(globalThis, 'fetch', async (target) => String(target).startsWith(issuer)
    ? Response.json({ keys: [jwk] })
    : new Response('Fecha,Competición,Apuesta\n'));
  const env = {
    ACCESS_ISSUER: issuer,
    ACCESS_AUDIENCE: audience,
    ASSETS: { fetch: async () => new Response('asset') },
  };
  const request = (path, init) => worker.fetch(new Request('https://sigmabet.es' + path, init), env);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  async function signedRequest(tokenAudience, expiration) {
    const header = encode({ alg: 'RS256', kid: 'test-key' });
    const claims = encode({ iss: issuer, aud: [tokenAudience], exp: expiration });
    const input = `${header}.${claims}`;
    const signature = await crypto.subtle.sign(algorithm, keyPair.privateKey, Buffer.from(input));
    return { headers: { 'Cf-Access-Jwt-Assertion': `${input}.${Buffer.from(signature).toString('base64url')}` } };
  }

  assert.equal((await request('/')).status, 200);
  assert.deepEqual((await (await request('/api/registro')).json()).rows, []);
  assert.equal((await request('/api/registro', { method: 'POST' })).status, 405);
  const legacy = await request('/material-grafico.html');
  assert.equal(legacy.headers.get('location'), 'https://sigmabet.es/admin/material-grafico.html');
  for (const route of ['/admin', '/admin/', '/admin/data/history.json', '/%61dmin/data/history.json']) {
    assert.equal((await request(route)).status, 403, route);
  }

  const future = Date.now() / 1000 + 60;
  const valid = await request('/admin/data/history.json', await signedRequest(audience, future));
  assert.equal(valid.status, 200);
  assert.match(valid.headers.get('cache-control'), /no-store/);
  assert.equal((await request('/admin/data/history.json', await signedRequest('other-audience', future))).status, 403);
  assert.equal((await request('/admin/data/history.json', await signedRequest(audience, future - 120))).status, 403);
});
