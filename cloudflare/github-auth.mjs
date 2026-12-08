const root = '/admin/';
const callback = '/admin/auth/callback';
const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };
const lifetime = 3600;
const encoder = new TextEncoder();
const encode = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
const cookie = (name, value, maxAge) => `${name}=${value}; Path=/admin; Secure; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
const getCookie = (request, name) => (request.headers.get('Cookie') ?? '').split(';')
  .map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
const configured = (env) => env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET && /^[\w-]+$/.test(env.GITHUB_ADMIN_LOGIN ?? '');
const failure = (reason = 'acceso') => new Response(
  `No se pudo iniciar sesión. Vuelve al panel de administración e inténtalo de nuevo. Referencia: ${reason}.`,
  { status: 403, headers },
);
const redirect = (location, cookies = []) => {
  const response = new Response(null, { status: 303, headers: { ...headers, Location: location } });
  for (const value of cookies) response.headers.append('Set-Cookie', value);
  return response;
};

async function key(secret) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function signature(secret, session) {
  return encode(new Uint8Array(await crypto.subtle.sign('HMAC', await key(secret), encoder.encode(`sigmabet-admin-v1:${session}`))));
}

export async function hasGitHubSession(request, env) {
  if (!configured(env)) return false;
  const session = getCookie(request, 'sigma_github');
  const match = /^(\d+)\.([\w-]{43})$/.exec(session ?? '');
  if (!match || Number(match[1]) <= Math.floor(Date.now() / 1000)) return false;
  const raw = Uint8Array.from(atob(match[2].replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0));
  return crypto.subtle.verify('HMAC', await key(env.GITHUB_CLIENT_SECRET), raw, encoder.encode(`sigmabet-admin-v1:${match[1]}`));
}

function finishDecap(origin, token, cookies) {
  const message = 'authorization:github:success:' + JSON.stringify({ token, provider: 'github' });
  const jsLiteral = (value) => JSON.stringify(value).replaceAll('<', '\\u003c');
  const nonce = random();
  const response = new Response(`<!doctype html><meta charset="utf-8"><title>Acceso a Decap</title><p>Volviendo a Decap…</p>
<script nonce="${nonce}">
const openerOrigin = ${jsLiteral(origin)};
window.addEventListener('message', (event) => {
  if (event.origin !== openerOrigin || event.source !== window.opener || event.data !== 'authorizing:github') return;
  window.opener.postMessage(${jsLiteral(message)}, openerOrigin);
});
window.opener?.postMessage('authorizing:github', openerOrigin);
</script>`, {
    headers: {
      ...headers, 'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors 'none'`,
    },
  });
  for (const value of cookies) response.headers.append('Set-Cookie', value);
  return response;
}

export async function githubAuth(request, env, path) {
  const url = new URL(request.url);
  if (path === '/admin/auth/logout') {
    if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin) return failure();
    return redirect(root, [cookie('sigma_github', '', 0)]);
  }
  if (request.method !== 'GET' || !configured(env)) return failure('configuración');

  if (path === '/admin/auth/login' || path === '/admin/auth/decap') {
    const mode = path.endsWith('/decap') ? 'decap' : 'login';
    if (mode === 'decap' && !await hasGitHubSession(request, env)) return failure();
    const state = random();
    const verifier = random();
    const challenge = encode(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(verifier))));
    const authorize = new URL('https://github.com/login/oauth/authorize');
    authorize.search = new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID, redirect_uri: url.origin + callback, state,
      code_challenge: challenge, code_challenge_method: 'S256',
      scope: mode === 'decap' ? 'public_repo' : '',
    });
    return redirect(authorize.href, [cookie('sigma_oauth', `${state}.${verifier}.${mode}`, 600)]);
  }

  if (path !== callback) return failure();
  const [state, verifier, mode] = (getCookie(request, 'sigma_oauth') ?? '').split('.');
  const code = url.searchParams.get('code');
  if (!state || state !== url.searchParams.get('state') || !verifier || !code ||
      !['login', 'decap'].includes(mode)) return failure('inicio-caducado');

  let stage = 'intercambio-github';
  try {
    const exchange = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8000),
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'SigmaBet',
      },
      body: new URLSearchParams({
        client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET,
        code, code_verifier: verifier, redirect_uri: url.origin + callback,
      }).toString(),
    });
    stage = `respuesta-github-${exchange.status}`;
    if (exchange.status >= 300 && exchange.status < 400) return failure(stage);
    const { access_token: token, error } = await exchange.json();
    if (!exchange.ok || typeof token !== 'string') {
      if (error === 'incorrect_client_credentials') return failure('credenciales-de-aplicación');
      if (error === 'bad_verification_code') return failure('código-caducado');
      if (error === 'redirect_uri_mismatch') return failure('url-de-retorno');
      return failure('intercambio-github');
    }
    stage = 'perfil-github';
    const identity = await fetch('https://api.github.com/user', {
      redirect: 'manual', signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'SigmaBet' },
    });
    if (!identity.ok) return failure('perfil-github');
    const { login } = await identity.json();
    if (login?.toLowerCase() !== env.GITHUB_ADMIN_LOGIN.toLowerCase()) return failure('cuenta-no-autorizada');

    stage = 'sesión-local';
    const expires = String(Math.floor(Date.now() / 1000) + lifetime);
    const cookies = [cookie('sigma_oauth', '', 0), cookie('sigma_github', `${expires}.${await signature(env.GITHUB_CLIENT_SECRET, expires)}`, lifetime)];
    return mode === 'decap' ? finishDecap(url.origin, token, cookies) : redirect(root, cookies);
  } catch {
    return failure(stage);
  }
}
