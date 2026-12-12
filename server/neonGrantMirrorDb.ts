import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "@shared/schema";

neonConfig.webSocketConstructor = ws;

let mirrorPool: Pool | undefined;
let mirrorDb: ReturnType<typeof drizzle<typeof schema>> | undefined;
let warnedMissingUrl = false;

export function getNeonGrantMirrorDb() {
  const connectionString = process.env.NEON_GRANT_SYNC_DATABASE_URL;
  if (!connectionString) {
    if (!warnedMissingUrl) {
      console.warn(
        "Neon grant mirroring is disabled: NEON_GRANT_SYNC_DATABASE_URL is not configured.",
      );
      warnedMissingUrl = true;
    }
    return null;
  }

  if (!mirrorDb) {
    mirrorPool = new Pool({ connectionString, max: 2 });
    mirrorDb = drizzle({ client: mirrorPool, schema });
  }

  return mirrorDb;
}
