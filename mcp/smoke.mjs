import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const url = new URL("https://grant.sequencingmaster.com/mcp");
const guide = await fetch(url);
assert.equal(guide.status, 200);
assert.match(guide.headers.get("content-type"), /text\/html/);
const html = await guide.text();
for (const cli of ["claude", "gemini", "codex"]) {
  assert(html.includes(cli + " mcp add "));
}
assert.equal((await fetch(url, {headers:{Accept:"text/event-stream"}})).status, 405);
const client = new Client({name:"nsf-smoke",version:"1.0.0"});
try {
  await client.connect(new StreamableHTTPClientTransport(url));
  const { tools } = await client.listTools();
  console.log(tools.map(t => t.name));
  assert.equal(tools.length, 2);
  const stats = await client.callTool({name:"grant_stats", arguments:{}});
  console.log(stats.content[0].text.slice(0,250));
  assert(stats.structuredContent.totalGrants > 0);
  const found = await client.callTool({name:"search_grants", arguments:{query:"quantum",state:"CA",pageSize:2}});
  if (found.isError) throw Error(found.content[0].text);
  const {total, grants} = found.structuredContent;
  console.log(total, grants.map(g=>g.id));
  assert.equal(grants.length, 2);
  assert(grants.every(g => g.state === "CA" && !("piEmail" in g)));
  assert((await client.callTool({name:"search_grants",arguments:{pageSize:21}})).isError);
  assert.equal((await fetch(url,{method:"POST",headers:{Origin:"https://example.org"}})).status,403);
  console.log("Passed");
} finally {
  await client.close();
}
