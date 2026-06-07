// One-time migration: import grants from local monthly JSON files into the database.
import fs from "fs/promises";
import path from "path";
import { NSFGrant } from "@shared/schema";
import { grantStore } from "../server/services/grantStore";
import { pool } from "../server/db";

async function main() {
  const monthlyDir = path.join(process.cwd(), "data", "monthly_grants");

  let files: string[] = [];
  try {
    files = (await fs.readdir(monthlyDir)).filter((f) => f.endsWith(".json"));
  } catch (err) {
    console.error("Could not read monthly_grants directory:", err);
    process.exit(1);
  }

  console.log(`Found ${files.length} monthly JSON files. Importing...`);

  let totalInserted = 0;
  for (const file of files.sort()) {
    try {
      const raw = await fs.readFile(path.join(monthlyDir, file), "utf-8");
      const grants: NSFGrant[] = JSON.parse(raw);
      const inserted = await grantStore.upsertGrants(grants);
      totalInserted += inserted;
      console.log(`  ${file}: ${grants.length} grants in file, ${inserted} newly inserted`);
    } catch (err) {
      console.error(`  Error importing ${file}:`, err);
    }
  }

  // Carry over the last-updated timestamp from the old stats file if present
  try {
    const statsRaw = await fs.readFile(path.join(process.cwd(), "data", "stats.json"), "utf-8");
    const stats = JSON.parse(statsRaw);
    if (stats.lastUpdated) {
      await grantStore.setLastUpdated(stats.lastUpdated);
      console.log(`Carried over lastUpdated: ${stats.lastUpdated}`);
    }
  } catch {
    await grantStore.setLastUpdated();
  }

  const count = await grantStore.getCount();
  console.log(`Import complete. Total grants in DB: ${count} (${totalInserted} inserted this run).`);
  await pool.end();
  process.exit(0);
}

main().catch((err) => {
  console.error("Import failed:", err);
  process.exit(1);
});
