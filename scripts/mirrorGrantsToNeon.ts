import { asc, eq, gt, sql } from "drizzle-orm";
import { appMeta, grants } from "../shared/schema";
import { closeNeonGrantMirrorDb, getNeonGrantMirrorDb } from "../server/neonGrantMirrorDb";
import { db, pool } from "../server/db";

const batchSize = 500;
const lastUpdatedKey = "grantsLastUpdated";

async function mirrorExistingGrants() {
  const mirrorDb = await getNeonGrantMirrorDb();
  if (!mirrorDb) {
    throw new Error("Set NEON_GRANT_SYNC_DATABASE_URL before running this sync.");
  }

  const [sourceCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(grants);
  const totalSourceRows = Number(sourceCount?.count ?? 0);

  let cursor: string | undefined;
  let scanned = 0;
  let inserted = 0;

  while (true) {
    const batch = await db
      .select()
      .from(grants)
      .where(cursor ? gt(grants.id, cursor) : undefined)
      .orderBy(asc(grants.id))
      .limit(batchSize);

    if (batch.length === 0) break;

    const newRows = await mirrorDb
      .insert(grants)
      .values(batch)
      .onConflictDoNothing({ target: grants.id })
      .returning({ id: grants.id });

    scanned += batch.length;
    inserted += newRows.length;
    cursor = batch[batch.length - 1].id;

    if (scanned % 5000 === 0 || scanned === totalSourceRows) {
      console.log(`Scanned ${scanned} of ${totalSourceRows} source grants.`);
    }
  }

  const [sourceLastUpdated] = await db
    .select()
    .from(appMeta)
    .where(eq(appMeta.key, lastUpdatedKey))
    .limit(1);

  if (sourceLastUpdated) {
    await mirrorDb
      .insert(appMeta)
      .values(sourceLastUpdated)
      .onConflictDoUpdate({
        target: appMeta.key,
        set: {
          value: sourceLastUpdated.value,
          updatedAt: sourceLastUpdated.updatedAt,
        },
      });
  }

  const [targetCount] = await mirrorDb
    .select({ count: sql<number>`count(*)::int` })
    .from(grants);
  const totalTargetRows = Number(targetCount?.count ?? 0);

  console.log(
    JSON.stringify({
      sourceRows: totalSourceRows,
      scannedRows: scanned,
      insertedRows: inserted,
      targetRows: totalTargetRows,
      lastUpdatedMirrored: Boolean(sourceLastUpdated),
    }),
  );

  if (scanned !== totalSourceRows || totalTargetRows < totalSourceRows) {
    throw new Error("Neon grant mirror finished with fewer rows than the source.");
  }
}

mirrorExistingGrants()
  .catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : "Neon grant mirror failed.",
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeNeonGrantMirrorDb();
    await pool.end();
  });
