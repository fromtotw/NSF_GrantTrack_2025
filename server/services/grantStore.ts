import { db } from "../db";
import { grants, appMeta } from "@shared/schema";
import { NSFGrant, GrantFilters, GrantStats } from "@shared/schema";
import { and, or, ilike, gte, lte, eq, inArray, desc, asc, sql } from "drizzle-orm";
import { getNeonGrantMirrorDb } from "../neonGrantMirrorDb";

const LAST_UPDATED_KEY = "grantsLastUpdated";

// Parse a MM/DD/YYYY date string into a Date (or null if invalid)
function parseGrantDate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.split("/");
  if (parts.length === 3) {
    const month = parseInt(parts[0], 10);
    const day = parseInt(parts[1], 10);
    const year = parseInt(parts[2], 10);
    if (!isNaN(month) && !isNaN(day) && !isNaN(year)) {
      return new Date(year, month - 1, day);
    }
  }
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
}

function parseAmount(value?: string | null): number {
  if (!value) return 0;
  return parseInt(value.replace(/[^\d]/g, ""), 10) || 0;
}

function monthKeyOf(date: Date | null): string | null {
  if (!date) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

// Convert a DB row back into the NSFGrant shape used throughout the app
function rowToGrant(row: typeof grants.$inferSelect): NSFGrant {
  return {
    id: row.id,
    agency: row.agency,
    title: row.title,
    abstractText: row.abstractText ?? undefined,
    awardeeCity: row.awardeeCity ?? "",
    awardeeName: row.awardeeName ?? "",
    awardeeStateCode: row.awardeeStateCode ?? "",
    awardeeZipCode: row.awardeeZipCode ?? undefined,
    date: row.date ?? "",
    startDate: row.startDate ?? undefined,
    expDate: row.expDate ?? undefined,
    fundsObligatedAmt: row.fundsObligatedAmt ?? "0",
    estimatedTotalAmt: row.estimatedTotalAmt ?? undefined,
    piFirstName: row.piFirstName ?? "",
    piLastName: row.piLastName ?? "",
    piEmail: row.piEmail ?? undefined,
    fundProgramName: row.fundProgramName ?? undefined,
    cfdaNumber: row.cfdaNumber ?? undefined,
    transType: row.transType ?? undefined,
    perfCity: row.perfCity ?? undefined,
    perfStateCode: row.perfStateCode ?? undefined,
    perfLocation: row.perfLocation ?? undefined,
    coPDPI: row.coPDPI ?? undefined,
    poName: row.poName ?? undefined,
    poEmail: row.poEmail ?? undefined,
    poPhone: row.poPhone ?? undefined,
    primaryProgram: row.primaryProgram ?? undefined,
    fetchedAt: row.fetchedAt ?? "",
    category: row.category ?? "",
    fileCategory: row.fileCategory ?? "",
  };
}

function grantToRow(grant: NSFGrant): typeof grants.$inferInsert {
  const awardDate = parseGrantDate(grant.date);
  return {
    id: grant.id,
    agency: grant.agency,
    title: grant.title,
    abstractText: grant.abstractText ?? null,
    awardeeCity: grant.awardeeCity ?? null,
    awardeeName: grant.awardeeName ?? null,
    awardeeStateCode: grant.awardeeStateCode ?? null,
    awardeeZipCode: grant.awardeeZipCode ?? null,
    date: grant.date ?? null,
    startDate: grant.startDate ?? null,
    expDate: grant.expDate ?? null,
    fundsObligatedAmt: grant.fundsObligatedAmt ?? null,
    estimatedTotalAmt: grant.estimatedTotalAmt ?? null,
    piFirstName: grant.piFirstName ?? null,
    piLastName: grant.piLastName ?? null,
    piEmail: grant.piEmail ?? null,
    fundProgramName: grant.fundProgramName ?? null,
    cfdaNumber: grant.cfdaNumber ?? null,
    transType: grant.transType ?? null,
    perfCity: grant.perfCity ?? null,
    perfStateCode: grant.perfStateCode ?? null,
    perfLocation: grant.perfLocation ?? null,
    coPDPI: grant.coPDPI ?? null,
    poName: grant.poName ?? null,
    poEmail: grant.poEmail ?? null,
    poPhone: grant.poPhone ?? null,
    primaryProgram: grant.primaryProgram ?? null,
    fetchedAt: grant.fetchedAt ?? null,
    category: grant.category ?? null,
    fileCategory: grant.fileCategory ?? null,
    awardDate: awardDate,
    fundsAmount: parseAmount(grant.fundsObligatedAmt),
    awardMonth: monthKeyOf(awardDate),
  };
}

export class GrantStore {
  // Insert grants idempotently and return records newly added to either store.
  async insertNewGrants(incoming: NSFGrant[]): Promise<NSFGrant[]> {
    if (incoming.length === 0) return [];

    // Deduplicate within the incoming batch by id
    const byId = new Map<string, NSFGrant>();
    for (const g of incoming) byId.set(g.id, g);
    const rows = Array.from(byId.values()).map(grantToRow);

    const insertedIds = new Set<string>();
    const mirrorDb = await getNeonGrantMirrorDb();
    const chunkSize = 500;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const result = await db
        .insert(grants)
        .values(chunk)
        .onConflictDoNothing({ target: grants.id })
        .returning({ id: grants.id });
      for (const row of result) insertedIds.add(row.id);

      if (mirrorDb) {
        const mirrorResult = await mirrorDb
          .insert(grants)
          .values(chunk)
          .onConflictDoNothing({ target: grants.id })
          .returning({ id: grants.id });
        for (const row of mirrorResult) insertedIds.add(row.id);
      }
    }
    return Array.from(byId.values()).filter((grant) => insertedIds.has(grant.id));
  }

  // Compatibility wrapper for import and backfill callers.
  async upsertGrants(incoming: NSFGrant[]): Promise<number> {
    return (await this.insertNewGrants(incoming)).length;
  }

  async getGrants(filters?: GrantFilters): Promise<{ grants: NSFGrant[]; total: number }> {
    const conditions = [];

    if (filters?.searchQuery) {
      const q = `%${filters.searchQuery}%`;
      conditions.push(
        or(
          ilike(grants.title, q),
          ilike(grants.awardeeName, q),
          ilike(grants.piFirstName, q),
          ilike(grants.piLastName, q),
          ilike(grants.abstractText, q),
        ),
      );
    }

    if (filters?.dateFrom) {
      conditions.push(gte(grants.awardDate, new Date(filters.dateFrom)));
    }
    if (filters?.dateTo) {
      const to = new Date(filters.dateTo);
      to.setHours(23, 59, 59, 999);
      conditions.push(lte(grants.awardDate, to));
    }

    if (filters?.fundPrograms && filters.fundPrograms.length > 0) {
      conditions.push(inArray(grants.fundProgramName, filters.fundPrograms));
    }

    if (filters?.minAmount != null) {
      conditions.push(gte(grants.fundsAmount, filters.minAmount));
    }
    if (filters?.maxAmount != null) {
      conditions.push(lte(grants.fundsAmount, filters.maxAmount));
    }

    if (filters?.selectedState) {
      conditions.push(eq(grants.awardeeStateCode, filters.selectedState));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Sorting. For date desc, push NULL/invalid dates to the bottom to match
    // the previous in-memory behavior (which treated them as epoch).
    let orderBy;
    switch (filters?.sortBy) {
      case "amount":
        orderBy = [desc(grants.fundsAmount)];
        break;
      case "title":
        orderBy = [asc(grants.title)];
        break;
      case "institution":
        orderBy = [asc(grants.awardeeName)];
        break;
      case "date":
      default:
        orderBy = [sql`${grants.awardDate} DESC NULLS LAST`];
        break;
    }

    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 25;
    const offset = (page - 1) * pageSize;

    const [rows, countResult] = await Promise.all([
      db
        .select()
        .from(grants)
        .where(whereClause)
        .orderBy(...orderBy)
        .limit(pageSize)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(grants)
        .where(whereClause),
    ]);

    const total = countResult[0]?.count ?? 0;
    const mapped = rows.map(rowToGrant).map((g) => ({
      ...g,
      abstractText: g.abstractText ? g.abstractText.substring(0, 200) : "",
    }));

    return { grants: mapped, total };
  }

  async getStats(): Promise<GrantStats | null> {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthKey = monthKeyOf(lastMonth);

    const [agg] = await db
      .select({
        totalGrants: sql<number>`count(*)::int`,
        totalFunding: sql<number>`coalesce(sum(${grants.fundsAmount}), 0)::bigint`,
        uniqueInstitutions: sql<number>`count(distinct ${grants.awardeeName})::int`,
      })
      .from(grants);

    const [newAgg] = await db
      .select({ newGrants: sql<number>`count(*)::int` })
      .from(grants)
      .where(eq(grants.awardMonth, lastMonthKey ?? ""));

    if (!agg || agg.totalGrants === 0) {
      return null;
    }

    const lastUpdated = (await this.getLastUpdated()) || new Date().toISOString();

    return {
      totalGrants: Number(agg.totalGrants),
      totalFunding: Number(agg.totalFunding),
      uniqueInstitutions: Number(agg.uniqueInstitutions),
      newGrants: Number(newAgg?.newGrants ?? 0),
      lastUpdated,
    };
  }

  async getCurrentMonthStats(): Promise<{ fundPrograms: { name: string; count: number }[]; totalGrants: number; totalFunding: number } | null> {
    // Find the most recent month present in the data
    const [latest] = await db
      .select({ month: grants.awardMonth })
      .from(grants)
      .where(sql`${grants.awardMonth} is not null`)
      .orderBy(desc(grants.awardMonth))
      .limit(1);

    if (!latest?.month) return null;

    const rows = await db
      .select({
        category: grants.category,
        fundsAmount: grants.fundsAmount,
      })
      .from(grants)
      .where(eq(grants.awardMonth, latest.month));

    const programCounts = rows.reduce((acc, r) => {
      const category = r.category || "Other";
      acc[category] = (acc[category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const fundPrograms = Object.entries(programCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const totalFunding = rows.reduce((sum, r) => sum + (r.fundsAmount || 0), 0);

    return {
      fundPrograms,
      totalGrants: rows.length,
      totalFunding,
    };
  }

  // Distinct months present (YYYY-MM), sorted ascending. Replaces monthly file listing.
  async getMonths(): Promise<string[]> {
    const rows = await db
      .selectDistinct({ month: grants.awardMonth })
      .from(grants)
      .where(sql`${grants.awardMonth} is not null`)
      .orderBy(asc(grants.awardMonth));
    return rows.map((r) => r.month!).filter(Boolean);
  }

  // Unique fund program names sorted by frequency (desc) then alphabetically
  async getFundPrograms(): Promise<string[]> {
    const rows = await db
      .select({
        name: grants.fundProgramName,
        count: sql<number>`count(*)::int`,
      })
      .from(grants)
      .where(sql`${grants.fundProgramName} is not null and trim(${grants.fundProgramName}) <> ''`)
      .groupBy(grants.fundProgramName)
      .orderBy(sql`count(*) desc`, asc(grants.fundProgramName));
    return rows.map((r) => r.name!).filter(Boolean);
  }

  // All grants (full abstract) — used for agent analysis and CSV export
  async getAllGrants(): Promise<NSFGrant[]> {
    const rows = await db.select().from(grants);
    return rows.map(rowToGrant);
  }

  async getCount(): Promise<number> {
    const [r] = await db.select({ count: sql<number>`count(*)::int` }).from(grants);
    return Number(r?.count ?? 0);
  }

  async getLastUpdated(): Promise<string | null> {
    const [row] = await db.select().from(appMeta).where(eq(appMeta.key, LAST_UPDATED_KEY));
    return row?.value ?? null;
  }

  async setLastUpdated(iso: string = new Date().toISOString()): Promise<void> {
    await db
      .insert(appMeta)
      .values({ key: LAST_UPDATED_KEY, value: iso, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value: iso, updatedAt: new Date() },
      });

    const mirrorDb = await getNeonGrantMirrorDb();
    if (mirrorDb) {
      await mirrorDb
        .insert(appMeta)
        .values({ key: LAST_UPDATED_KEY, value: iso, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: appMeta.key,
          set: { value: iso, updatedAt: new Date() },
        });
    }
  }
}

export const grantStore = new GrantStore();
