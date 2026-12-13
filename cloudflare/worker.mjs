import {
  exportGrants,
  getCategories,
  getCurrentMonthStats,
  getFundPrograms,
  getGrants,
  getStats,
} from "./neon-api.mjs";
import { refreshNeonGrants } from "./refresh.mjs";

const REPLIT_ORIGIN = 'https://grant-track.replit.app';

const PUBLIC_GET_PATHS = new Set([
  '/api/payments/plans',
]);

const NEON_GET_ROUTES = new Map([
  ["/api/grants", (env, url) => getGrants(env, url.searchParams)],
  ["/api/grants/export", async (env, url) => ({
    csv: await exportGrants(env, url.searchParams),
  })],
  ["/api/stats", (env) => getStats(env)],
  ["/api/stats/current-month", (env) => getCurrentMonthStats(env)],
  ["/api/categories", (env) => getCategories(env)],
  ["/api/fund-programs", (env) => getFundPrograms(env)],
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
  async scheduled(_controller, env, context) {
    context.waitUntil(
      refreshNeonGrants(env)
        .then((result) => {
          console.log("Scheduled NSF refresh completed", result);
        })
        .catch((error) => {
          console.error("Scheduled NSF refresh failed", {
            errorName: error instanceof Error ? error.name : "UnknownError",
            message: error instanceof Error ? error.message : "Unknown error",
          });
          throw error;
        }),
    );
  },

  async fetch(request, env) {
    const url = new URL(request.url);

    if (REPLIT_ACCOUNT_PATHS.some((path) => url.pathname === path || url.pathname.startsWith(`${path}/`))) {
      return redirectToReplit(request);
    }

    if (url.pathname === '/api/login' || url.pathname === '/api/logout') {
      return redirectToReplit(request);
    }

    if (url.pathname.startsWith('/api/')) {
      const neonHandler = NEON_GET_ROUTES.get(url.pathname);
      if (neonHandler && request.method !== 'GET') {
        return Response.json(
          { message: "This public Neon endpoint supports GET requests only." },
          { status: 405, headers: { 'Cache-Control': 'no-store', Allow: 'GET' } },
        );
      }

      if (neonHandler) {
        try {
          const result = await neonHandler(env, url);
          if (url.pathname === "/api/grants/export") {
            return new Response(result.csv, {
              headers: {
                "Content-Type": "text/csv; charset=utf-8",
                "Content-Disposition": "attachment; filename=nsf_grants.csv",
                "Cache-Control": "public, max-age=15, s-maxage=15",
              },
            });
          }
          return Response.json(result, {
            headers: { "Cache-Control": "public, max-age=15, s-maxage=15" },
          });
        } catch (error) {
          console.error("Neon read API failed", {
            path: url.pathname,
            errorName: error instanceof Error ? error.name : "UnknownError",
          });
          return Response.json(
            { message: "The Neon grants service is not available for this request." },
            { status: 503, headers: { "Cache-Control": "no-store" } },
          );
        }
      }

      if (request.method !== 'GET') {
        return Response.json(
          { message: 'This preview keeps account actions on the current NSF Grants Tracker site.' },
          { status: 401, headers: { 'Cache-Control': 'no-store' } },
        );
      }

      if (!PUBLIC_GET_PATHS.has(url.pathname)) {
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
