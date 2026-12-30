# NSF Grants MCP

Open https://grant.sequencingmaster.com/mcp for the Claude, Gemini CLI and Codex setup guide. The same URL handles Streamable HTTP POST requests without authentication. SSE GET requests return 405.

For Codex CLI run `codex mcp add nsf-grants --url https://grant.sequencingmaster.com/mcp`.

- `search_grants` searches existing awards. Try `{"query":"quantum","state":"CA","pageSize":5,"sortBy":"amount"}`. Optional award dates use YYYY-MM-DD, amounts use USD. Results include a short abstract preview and an NSF link. Default page size is 5, maximum 20.
- `grant_stats` returns Tracker totals and the last refresh time. The dataset covers awards tracked by this site. It does not list open funding opportunities.

The Worker calls two public GET endpoints via a service binding. It has no database credentials. Rate limit is 60 requests per IP per minute per Cloudflare location. Browser requests with a different Origin are rejected. Use a server-side client.

From this directory run `npm ci`, then `npx wrangler@4.177.0 deploy --config wrangler.toml`. Run `node smoke.mjs` to verify the live endpoint.
