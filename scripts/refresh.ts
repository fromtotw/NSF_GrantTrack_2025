// Standalone grant refresh — designed to run as a Replit Scheduled Deployment.
// Fetches recent NSF grants, upserts them into the database, updates the
// last-updated marker, then exits. No web server, no setInterval.
import { NSFApiService } from "../server/services/nsfApi";
import { grantStore } from "../server/services/grantStore";
import { pool } from "../server/db";

// How many days back to fetch. Falls back to staleness-based catch-up.
const DEFAULT_DAYS = 7;

async function main() {
  const nsfApi = new NSFApiService();

  // Determine how many days to fetch based on how stale the data is.
  let daysToFetch = DEFAULT_DAYS;
  const lastUpdatedIso = await grantStore.getLastUpdated();
  if (lastUpdatedIso) {
    const daysOld = (Date.now() - new Date(lastUpdatedIso).getTime()) / (1000 * 60 * 60 * 24);
    // Add a 2-day buffer so we never leave a gap between runs.
    daysToFetch = Math.max(DEFAULT_DAYS, Math.ceil(daysOld) + 2);
  }

  console.log(`Refreshing grants: fetching last ${daysToFetch} days from NSF...`);
  const grants = await nsfApi.fetchRecentGrants(daysToFetch);
  console.log(`Fetched ${grants.length} grants from NSF.`);

  const inserted = await grantStore.upsertGrants(grants);
  await grantStore.setLastUpdated();

  const total = await grantStore.getCount();
  console.log(`Done. Inserted ${inserted} new grants. Total in DB: ${total}.`);

  await pool.end();
  process.exit(0);
}

main().catch(async (err) => {
  console.error("Refresh failed:", err);
  try {
    await pool.end();
  } catch {}
  process.exit(1);
});
