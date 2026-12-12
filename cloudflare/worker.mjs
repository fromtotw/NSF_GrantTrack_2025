const REPLIT_ORIGIN = 'https://grant-track.replit.app';

const PUBLIC_GET_PATHS = new Set([
  '/api/grants',
  '/api/grants/export',
  '/api/stats',
  '/api/stats/current-month',
  '/api/categories',
  '/api/fund-programs',
  '/api/payments/plans',
]);

const REPLIT_ACCOUNT_PATHS = [
  '/auth',
  '/profile',
  '/grant-alerts',
  '/nmin_123',
  '/agent',
];

function redirectToReplit(request, pathname = new URL(request.url).pathname) {
  const destination = new URL(pathname + new URL(request.url).search, REPLIT_ORIGIN);
  return Response.redirect(destination.toString(), 302);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (REPLIT_ACCOUNT_PATHS.some((path) => url.pathname === path || url.pathname.startsWith(`${path}/`))) {
      return redirectToReplit(request);
    }

    if (url.pathname === '/api/login' || url.pathname === '/api/logout') {
      return redirectToReplit(request);
    }

    if (url.pathname.startsWith('/api/')) {
      if (request.method !== 'GET' || !PUBLIC_GET_PATHS.has(url.pathname)) {
        return Response.json(
          { message: 'This preview keeps account actions on the current NSF Grants Tracker site.' },
          { status: 401, headers: { 'Cache-Control': 'no-store' } },
        );
      }

      try {
        const upstreamUrl = new URL(url.pathname + url.search, REPLIT_ORIGIN);
        const upstream = await fetch(upstreamUrl, {
          method: 'GET',
          headers: { Accept: request.headers.get('Accept') ?? 'application/json' },
          cf: { cacheEverything: true, cacheTtl: 30 },
        });
        const headers = new Headers(upstream.headers);
        headers.set('Cache-Control', 'public, max-age=30, s-maxage=30');
        headers.delete('Set-Cookie');
        return new Response(upstream.body, {
          status: upstream.status,
          statusText: upstream.statusText,
          headers,
        });
      } catch {
        return Response.json(
          { message: 'The current grants service is temporarily unavailable.' },
          { status: 502, headers: { 'Cache-Control': 'no-store' } },
        );
      }
    }

    const asset = await env.ASSETS.fetch(request);
    if (!asset.ok) return asset;

    const headers = new Headers(asset.headers);
    const extension = url.pathname.split('.').pop()?.toLowerCase();
    const contentTypes = {
      css: 'text/css; charset=utf-8',
      html: 'text/html; charset=utf-8',
      js: 'text/javascript; charset=utf-8',
      json: 'application/json; charset=utf-8',
    };
    if (extension && contentTypes[extension]) {
      headers.set('Content-Type', contentTypes[extension]);
    }
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(asset.body, { status: asset.status, headers });
  },
};
