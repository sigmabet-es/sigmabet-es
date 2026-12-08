import registry from '../api/registro.js';
import { hasAdminAccess } from './access.mjs';

const privateHeaders = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
};

export default {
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
    if (normalized === '/api/registro' || normalized === '/api/registro/') {
      if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
      return registry.getResponse(env.SIGMABET_REGISTRY_CSV_URL);
    }
    if (normalized === '/admin' || normalized.startsWith('/admin/')) {
      if (!await hasAdminAccess(request, env)) {
        return new Response('Acceso reservado a administradores.', { status: 403, headers: privateHeaders });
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
