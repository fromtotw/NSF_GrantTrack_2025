import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import guide from "./guide.html";

const origin = "https://grant.sequencingmaster.com";
const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true };
const result = data => ({ content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data });

function createServer(env) {
  const server = new McpServer({ name: "nsf-grants", version: "1.0.0" });
  async function read(path) {
    const response = await env.GRANTS.fetch(origin + path);
    if (!response.ok) throw new Error("NSF data unavailable. Retry later.");
    return response.json();
  }
  server.registerTool("search_grants", {
    description: "Search awarded NSF grants (not open opportunities). Partial text matches title, abstract, institution or investigator name. Inclusive award dates and USD amounts. Newest first by default.",
    annotations,
    inputSchema: z.strictObject({
      query: z.string().trim().min(1).max(200).optional(),
      state: z.string().regex(/^[A-Za-z]{2}$/).optional().describe("Two-letter US state code"),
      dateFrom: z.iso.date().optional(),
      dateTo: z.iso.date().optional(),
      minAmount: z.number().nonnegative().optional(),
      maxAmount: z.number().nonnegative().optional(),
      sortBy: z.enum(["date","amount","title","institution"]).default("date"),
      page: z.int().min(1).max(100000).default(1),
      pageSize: z.int().min(1).max(20).default(5),
    }),
  }, async ({query, state, ...filters}) => {
    if (filters.dateFrom > filters.dateTo || filters.minAmount > filters.maxAmount)
      throw new Error("Lower bound exceeds upper bound.");
    const params = new URLSearchParams(filters);
    if (query) params.set("searchQuery", query.replace(/[\\%_]/g, "\\$&"));
    if (state) params.set("selectedState", state.toUpperCase());
    const { grants, total } = await read("/api/grants?" + params);
    return result({
      total, page: filters.page, pageSize: filters.pageSize,
      grants: grants.map(g => ({
        id: g.id, title: g.title, institution: g.awardeeName, state: g.awardeeStateCode,
        investigator: [g.piFirstName, g.piLastName].filter(Boolean).join(" "),
        program: g.fundProgramName, awardDate: g.date, obligatedUSD: g.fundsObligatedAmt,
        abstractPreview: g.abstractText?.slice(0, 600),
        url: "https://www.nsf.gov/awardsearch/showAward?AWD_ID=" + encodeURIComponent(g.id),
      })),
    });
  });
  server.registerTool("grant_stats", {
    description: "NSF Tracker dataset totals: grant count, funding in USD, institutions, previous calendar month grant count (newGrants) and last update.",
    annotations, inputSchema: z.strictObject({}),
  }, async () => {
    const {totalGrants, totalFunding, uniqueInstitutions, newGrants, lastUpdated} = await read("/api/stats");
    return result({totalGrants, totalFunding, uniqueInstitutions, newGrants, lastUpdated});
  });
  return server;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.origin !== origin) return new Response(null, {status:404});
    if (!["/mcp", "/mcp/"].includes(url.pathname)) return env.GRANTS.fetch(request);
    if (request.method === "HEAD" || (request.method === "GET" &&
        !request.headers.get("accept")?.includes("text/event-stream"))) {
      return new Response(request.method === "HEAD" ? null : guide, {headers:{
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
        "Vary": "Accept",
        "X-Content-Type-Options": "nosniff",
      }});
    }
    const from = request.headers.get("Origin");
    if (from && from !== origin) return new Response(null, {status:403});
    if (request.method !== "POST") return new Response(null, {status:405, headers:{Allow:"POST"}});
    if (!(await env.LIMIT.limit({key: request.headers.get("CF-Connecting-IP") || "unknown"})).success)
      return new Response(null, {status:429, headers:{"Retry-After":"60"}});
    if (Number(request.headers.get("content-length")) > 65536) return new Response(null, {status:413});
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined, enableJsonResponse: true,
    });
    const server = createServer(env);
    await server.connect(transport);
    return transport.handleRequest(request);
  },
};
