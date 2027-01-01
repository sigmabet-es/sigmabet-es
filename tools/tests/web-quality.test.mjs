import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import worker from '../../cloudflare/worker.mjs';

const read = file => readFile(new URL('../../' + file, import.meta.url), 'utf8');
const serve = (headers = {}) => worker.fetch(new Request('https://sigmabet.es/'), {
  ASSETS: {fetch: async () => new Response('SigmaBet', {headers:{'Content-Type':'text/html', ...headers}})}
});

test('El HTML público limita permisos, incrustaciones y detección de tipo', async () => {
  const {headers} = await serve();
  assert.equal(headers.get('X-Content-Type-Options'), 'nosniff');
  assert.match(headers.get('Content-Security-Policy'), /frame-ancestors 'self'/);
  for (const feature of ['geolocation','camera','microphone']) {
    assert.ok(headers.get('Permissions-Policy').includes(feature + '=()'));
  }
  assert.equal(headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
  assert.equal(headers.has('X-Robots-Tag'), false);
});

test('Las políticas restrictivas existentes se respetan', async () => {
  const policy = "default-src 'none'; frame-ancestors 'none'";
  const {headers} = await serve({'Content-Security-Policy':policy, 'Referrer-Policy':'no-referrer'});
  assert.equal(headers.get('Content-Security-Policy'), policy);
  assert.equal(headers.get('Referrer-Policy'), 'no-referrer');
});

test('Estado y recuento del registro con avisos únicos y accesibles', async () => {
  const html = await read('registro.html');
  for (const key of ['status','count']) {
    assert.equal(html.match(new RegExp('data-registry-' + key + '\\b','g'))?.length, 1);
    assert.match(html,new RegExp('data-registry-' + key + '[^>]*role="status"'));
  }
  assert.doesNotMatch(html,/data-registry-warning/);
});

function luminance(hex) {
  return hex.match(/../g).reduce((sum, pair, i) => {
    const n = parseInt(pair,16) / 255;
    return sum + [0.2126,0.7152,0.0722][i] * (n <= .04045 ? n / 12.92 : ((n+.055)/1.055)**2.4);
  },0);
}
test('Contraste de la paleta del estado del registro AA', async () => {
  const css = await read('assets/css/sigma.css');
  const bg = css.match(/body:has\(\.sb-header\)\s*\{\s*--sb-bg:\s*#([\da-f]{6})/i)[1];
  const fg = css.match(/\.registry-status:not\(\.data-warning\)[^{]+\{\s*color:\s*#([\da-f]{6})/i)[1];
  assert.ok((luminance(fg)+.05)/(luminance(bg)+.05) >= 4.5);
});
