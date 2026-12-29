import {
  exportGrants,
  getCategories,
  getCurrentMonthStats,
  getFundPrograms,
  getGrants,
  getStats,
} from "./neon-api.mjs";
import { refreshNeonGrants } from "./refresh.mjs";

import { api, jobs } from "./accounts.mjs";

const NEON_GET_ROUTES = new Map([
  ["/api/grants", (env, url) => getGrants(env, url.searchParams)],
  [
    "/api/grants/export",
    async (env, url) => ({
      csv: await exportGrants(env, url.searchParams),
    }),
  ],
  ["/api/stats", (env) => getStats(env)],
  ["/api/stats/current-month", (env) => getCurrentMonthStats(env)],
  ["/api/categories", (env) => getCategories(env)],
  ["/api/fund-programs", (env) => getFundPrograms(env)],
]);

export default {
  async scheduled(_controller, env, context) {
    if (_controller.cron !== "0 4 * * *") {
      context.waitUntil(jobs(env));
      return;
    }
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

    if (url.pathname.startsWith("/api/")) {
      const neonHandler = NEON_GET_ROUTES.get(url.pathname);
      if (neonHandler && request.method !== "GET") {
        return Response.json(
          { message: "This public Neon endpoint supports GET requests only." },
          {
            status: 405,
            headers: { "Cache-Control": "no-store", Allow: "GET" },
          },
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
            {
              message:
                "The Neon grants service is not available for this request.",
            },
            { status: 503, headers: { "Cache-Control": "no-store" } },
          );
        }
      }

      return api(request, env, url);
    }

    const asset = await env.ASSETS.fetch(request);
    if (!asset.ok) return asset;

    const headers = new Headers(asset.headers);
    const extension = url.pathname.split(".").pop()?.toLowerCase();
    const contentTypes = {
      css: "text/css; charset=utf-8",
      html: "text/html; charset=utf-8",
      js: "text/javascript; charset=utf-8",
      json: "application/json; charset=utf-8",
    };
    if (extension && contentTypes[extension]) {
      headers.set("Content-Type", contentTypes[extension]);
    }
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(asset.body, { status: asset.status, headers });
  },
};
