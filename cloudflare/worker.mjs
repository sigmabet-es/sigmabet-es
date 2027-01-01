export { DgojRotation } from './dgoj-rotation.mjs';
import { noticeHead } from '../assets/js/responsible-gaming.mjs';
export { Publications } from './publications.mjs';
import { publicRegistry, publicPage, publish } from './publications.mjs';
import { githubAuth, hasGitHubSession } from './github-auth.mjs';

const privateHeaders = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
};

const site = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    // Keep asset and Worker routing in agreement for protected paths.
    if (/%(?![a-f\d]{2})|%(?:2f|5c|25|00)/i.test(path)) {
      return new Response('Ruta no válida.', { status: 400 });
    }
    let normalized;
    try {
      normalized = decodeURIComponent(path).replace(/\/{2,}/g, '/').toLowerCase();
    } catch {
      return new Response('Ruta no válida.', { status: 400 });
    }
    if (normalized === '/privado' || normalized.startsWith('/privado/') ||
        normalized === '/material-grafico' || normalized === '/material-grafico.html') {
      const target = normalized.startsWith('/material-grafico') ? '/admin/material-grafico.html' : '/admin/';
      return Response.redirect(new URL(target, url), 302);
    }
    if (normalized === '/api/juego-seguro/aviso') {
      if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin) {
        return new Response(null, { status: 403, headers: privateHeaders });
      }
      try {
        const rotation = env.DGOJ_ROTATION.get(env.DGOJ_ROTATION.idFromName('web:editorial'));
        return await rotation.fetch('https://rotation.internal/web');
      } catch {
        return new Response(null, { status: 503, headers: privateHeaders });
      }
    }
    if (normalized === '/api/registro' || normalized === '/api/registro/') {
      if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
      return publicRegistry(env);
    }
    const bet = normalized.match(/^\/apuesta\/([a-z0-9][a-z0-9_-]{0,79})\/?$/);
    if (bet && ['GET', 'HEAD'].includes(request.method)) return publicPage(request, env, bet[1]);
    if (normalized.startsWith('/admin/auth/')) return githubAuth(request, env, normalized);
    if (normalized === '/admin' || normalized.startsWith('/admin/')) {
      const signedIn = await hasGitHubSession(request, env);
      if (!signedIn && (normalized === '/admin' || normalized === '/admin/' || normalized === '/admin/index.html')) {
        return new Response('<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SigmaBet · Administración</title>' + noticeHead + '<link rel="stylesheet" href="/assets/css/private-access.css"><main class="private-shell"><h1>Administración de SigmaBet</h1><a class="primary" href="/admin/auth/login">Entrar con GitHub</a></main>', {
          headers: { ...privateHeaders, 'Content-Type': 'text/html; charset=utf-8' },
        });
      }
      if (!signedIn) {
        return new Response('Acceso reservado a administradores.', { status: 403, headers: privateHeaders });
      }
      if (normalized === '/admin/publicaciones') return publish(request, env);
      if (normalized === '/admin/dgoj-assignment') {
        if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin) {
          return new Response('Petición no permitida.', { status: 403, headers: privateHeaders });
        }
        try {
          const body = await request.text();
          if (body.length > 200) return new Response(null, { status: 413, headers: privateHeaders });
          const payload = JSON.parse(body);
          const rotation = env.DGOJ_ROTATION.get(env.DGOJ_ROTATION.idFromName('sigmabet'));
          return await rotation.fetch('https://rotation.internal/', { method: 'POST', body: JSON.stringify(payload) });
        } catch {
          return new Response('Rotación no disponible.', { status: 503, headers: privateHeaders });
        }
      }
      const response = await env.ASSETS.fetch(request);
      const headers = new Headers(response.headers);
      for (const [name, value] of Object.entries(privateHeaders)) headers.set(name, value);
      return new Response(response.body, { status: response.status, headers });
    }
    const response = await env.ASSETS.fetch(request);
    if (!normalized.startsWith('/senal-sigma')) return response;
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(privateHeaders)) headers.set(name, value);
    return new Response(response.body, { status: response.status, headers });
  },
};

export default {
  async fetch(request, env) {
    const response = await site.fetch(request, env);
    const headers = new Headers(response.headers);
    headers.set('X-Content-Type-Options', 'nosniff');
    if (!headers.has('Referrer-Policy')) headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (headers.get('Content-Type')?.includes('text/html')) {
      if (!headers.has('Permissions-Policy')) headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
      // Conservar la política más estricta de autenticación y permitir vistas internas.
      if (!headers.has('Content-Security-Policy')) {
        headers.set('Content-Security-Policy', "base-uri 'self'; object-src 'none'; frame-ancestors 'self'");
      }
    }
    if (new URL(request.url).hostname.endsWith('.workers.dev')) {
      headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    }
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};
