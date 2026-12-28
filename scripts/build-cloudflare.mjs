// Build cloudflare/worker.mjs for the Cloudflare Worker (nsf-grants-preview).
// Same esbuild options as the original npm script, run through the JS API so Windows cmd works too.
// Run `npm run build` first: that creates dist/public (the static assets the Worker serves).
import { build } from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

await build({
  absWorkingDir: root,
  entryPoints: ["cloudflare/worker.mjs"],
  bundle: true,
  format: "esm",
  platform: "node",
  conditions: ["workerd"],
  external: ["cloudflare:sockets"],
  target: "es2022",
  banner: {
    js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);',
  },
  outfile: "dist/cloudflare/worker.mjs",
  minify: true,
  logLevel: "info",
});
