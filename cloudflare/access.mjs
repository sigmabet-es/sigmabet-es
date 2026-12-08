const decode = (segment) =>
  Uint8Array.from(atob(segment.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0));
const readJson = (segment) => JSON.parse(new TextDecoder().decode(decode(segment)));

export async function hasAdminAccess(request, env) {
  const assertion = request.headers.get('Cf-Access-Jwt-Assertion');
  const issuer = env.ACCESS_ISSUER;
  const audience = env.ACCESS_AUDIENCE;
  if (!assertion || !/^https:\/\/[a-z\d-]+\.cloudflareaccess\.com$/.test(issuer ?? '') || !audience) {
    return false;
  }

  try {
    const parts = assertion.split('.');
    if (parts.length !== 3 || !parts.every((part) => /^[\w-]+$/.test(part))) return false;
    const [headerPart, claimsPart, signature] = parts;
    const header = readJson(headerPart);
    const claims = readJson(claimsPart);
    const now = Date.now() / 1000;
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' ||
        claims.iss !== issuer || !Array.isArray(claims.aud) || !claims.aud.includes(audience) ||
        !Number.isFinite(claims.exp) || claims.exp <= now ||
        (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now))) return false;

    const response = await fetch(`${issuer}/cdn-cgi/access/certs`, {
      redirect: 'error',
      cf: { cacheTtl: 300, cacheEverything: true },
    });
    if (!response.ok) return false;
    const { keys } = await response.json();
    const jwk = keys.find((key) => key.kid === header.kid && key.kty === 'RSA');
    if (!jwk) return false;

    const algorithm = 'RSASSA-PKCS1-v1_5';
    const key = await crypto.subtle.importKey('jwk', jwk, { name: algorithm, hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify(algorithm, key, decode(signature),
      new TextEncoder().encode(`${headerPart}.${claimsPart}`));
  } catch {
    return false;
  }
}
