import { Client } from "@neondatabase/serverless";

const GRANT_COLUMNS = `
  id,
  agency,
  title,
  left(coalesce(abstract_text, ''), 200) AS "abstractText",
  coalesce(awardee_city, '') AS "awardeeCity",
  coalesce(awardee_name, '') AS "awardeeName",
  coalesce(awardee_state_code, '') AS "awardeeStateCode",
  awardee_zip_code AS "awardeeZipCode",
  coalesce(date, '') AS date,
  start_date AS "startDate",
  exp_date AS "expDate",
  coalesce(funds_obligated_amt, '0') AS "fundsObligatedAmt",
  estimated_total_amt AS "estimatedTotalAmt",
  coalesce(pi_first_name, '') AS "piFirstName",
  coalesce(pi_last_name, '') AS "piLastName",
  pi_email AS "piEmail",
  fund_program_name AS "fundProgramName",
  cfda_number AS "cfdaNumber",
  trans_type AS "transType",
  perf_city AS "perfCity",
  perf_state_code AS "perfStateCode",
  perf_location AS "perfLocation",
  co_pd_pi AS "coPDPI",
  po_name AS "poName",
  po_email AS "poEmail",
  po_phone AS "poPhone",
  primary_program AS "primaryProgram",
  coalesce(fetched_at, '') AS "fetchedAt",
  coalesce(category, '') AS category,
  coalesce(file_category, '') AS "fileCategory"
`;

async function withClient(env, callback) {
  const connectionString = env.HYPERDRIVE?.connectionString;
  if (!connectionString) {
    throw new Error("Neon Hyperdrive binding is not configured.");
  }

  const client = new Client({ connectionString });
  await client.connect();
  try {
    return await callback(client);
  } finally {
    await client.end();
  }
}

function safeDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value ?? "") ? value : null;
}

function buildFilters(params) {
  const clauses = [];
  const values = [];
  const add = (clause, value) => {
    values.push(value);
    clauses.push(clause.replace("?", `$${values.length}`));
  };

  const search = params.get("searchQuery")?.trim().slice(0, 200);
  if (search) {
    values.push(`%${search}%`);
    const p = `$${values.length}`;
    clauses.push(
      `(title ILIKE ${p} OR awardee_name ILIKE ${p} OR pi_first_name ILIKE ${p} OR pi_last_name ILIKE ${p} OR abstract_text ILIKE ${p})`,
    );
  }

  const dateFrom = safeDate(params.get("dateFrom"));
  if (dateFrom) add("award_date >= ?::date", dateFrom);
  const dateTo = safeDate(params.get("dateTo"));
  if (dateTo) add("award_date < (?::date + interval '1 day')", dateTo);

  for (const program of params.getAll("fundPrograms").slice(0, 100)) {
    add("fund_program_name = ?", program);
  }
  if (params.getAll("fundPrograms").length > 0 && clauses.length > 0) {
    const programCount = Math.min(params.getAll("fundPrograms").length, 100);
    const programClauses = clauses.splice(-programCount);
    const programValues = values.splice(-programCount);
    values.push(...programValues);
    clauses.push(`(${programClauses.join(" OR ")})`);
  }

  const minAmount = Number(params.get("minAmount"));
  if (params.has("minAmount") && Number.isFinite(minAmount)) {
    add("funds_amount >= ?", minAmount);
  }
  const maxAmount = Number(params.get("maxAmount"));
  if (params.has("maxAmount") && Number.isFinite(maxAmount)) {
    add("funds_amount <= ?", maxAmount);
  }

  const state = params.get("selectedState")?.trim().slice(0, 10);
  if (state) add("awardee_state_code = ?", state);

  return {
    where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "",
    values,
  };
}

function sortClause(params) {
  switch (params.get("sortBy")) {
    case "amount":
      return "funds_amount DESC";
    case "title":
      return "title ASC";
    case "institution":
      return "awardee_name ASC";
    case "date":
    default:
      return "award_date DESC NULLS LAST";
  }
}

function pageOptions(params, defaultSize = 25) {
  const parsedPage = Number.parseInt(params.get("page") ?? "1", 10);
  const parsedSize = Number.parseInt(params.get("pageSize") ?? String(defaultSize), 10);
  return {
    page: Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1,
    pageSize: Number.isFinite(parsedSize) ? Math.min(100, Math.max(1, parsedSize)) : defaultSize,
  };
}

async function queryGrants(client, params, defaultPageSize = 25) {
  const filters = buildFilters(params);
  const { page, pageSize } = pageOptions(params, defaultPageSize);
  const countResult = await client.query(
    `SELECT count(*)::int AS total FROM grants ${filters.where}`,
    filters.values,
  );
  const offset = (page - 1) * pageSize;
  const result = await client.query(
    `SELECT ${GRANT_COLUMNS} FROM grants ${filters.where} ORDER BY ${sortClause(params)} LIMIT $${filters.values.length + 1} OFFSET $${filters.values.length + 2}`,
    [...filters.values, pageSize, offset],
  );
  return {
    grants: result.rows,
    total: Number(countResult.rows[0]?.total ?? 0),
  };
}

export async function getGrants(env, params) {
  return withClient(env, (client) => queryGrants(client, params));
}

export async function exportGrants(env, params) {
  return withClient(env, async (client) => {
    const { grants: rows } = await queryGrants(client, params, 25);
    const headers = [
      "ID",
      "Title",
      "PI Name",
      "Institution",
      "City",
      "State",
      "Funding Amount",
      "Award Date",
      "Program",
      "Category",
    ];
    const csvValue = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csvRows = rows.map((grant) =>
      [
        csvValue(grant.id),
        csvValue(grant.title),
        csvValue(`${grant.piFirstName} ${grant.piLastName}`.trim()),
        csvValue(grant.awardeeName),
        csvValue(grant.awardeeCity),
        csvValue(grant.awardeeStateCode),
        csvValue(grant.fundsObligatedAmt),
        csvValue(grant.date),
        csvValue(grant.fundProgramName),
        csvValue(grant.category),
      ].join(","),
    );
    return [headers.join(","), ...csvRows].join("\n");
  });
}

export async function getStats(env) {
  return withClient(env, async (client) => {
    const now = new Date();
    const lastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const lastMonthKey = `${lastMonth.getUTCFullYear()}-${String(lastMonth.getUTCMonth() + 1).padStart(2, "0")}`;
    const [aggregate, recent, updated] = await Promise.all([
      client.query(`
        SELECT count(*)::int AS "totalGrants",
               coalesce(sum(funds_amount), 0)::text AS "totalFunding",
               count(DISTINCT awardee_name)::int AS "uniqueInstitutions"
        FROM grants
      `),
      client.query("SELECT count(*)::int AS count FROM grants WHERE award_month = $1", [lastMonthKey]),
      client.query("SELECT value FROM app_meta WHERE key = $1 LIMIT 1", ["grantsLastUpdated"]),
    ]);
    const row = aggregate.rows[0] ?? {};
    return {
      totalGrants: Number(row.totalGrants ?? 0),
      totalFunding: Number(row.totalFunding ?? 0),
      uniqueInstitutions: Number(row.uniqueInstitutions ?? 0),
      newGrants: Number(recent.rows[0]?.count ?? 0),
      lastUpdated: updated.rows[0]?.value ?? new Date().toISOString(),
    };
  });
}

export async function getCurrentMonthStats(env) {
  return withClient(env, async (client) => {
    const latest = await client.query(
      "SELECT max(award_month) AS month FROM grants WHERE award_month IS NOT NULL",
    );
    const month = latest.rows[0]?.month;
    if (!month) return { fundPrograms: [], totalGrants: 0, totalFunding: 0 };

    const result = await client.query(
      `SELECT coalesce(category, 'Other') AS name,
              count(*)::int AS count,
              coalesce(sum(funds_amount), 0)::text AS funding
       FROM grants
       WHERE award_month = $1
       GROUP BY category
       ORDER BY count(*) DESC`,
      [month],
    );
    return {
      fundPrograms: result.rows.map(({ name, count }) => ({ name, count: Number(count) })),
      totalGrants: result.rows.reduce((sum, row) => sum + Number(row.count), 0),
      totalFunding: result.rows.reduce((sum, row) => sum + Number(row.funding), 0),
    };
  });
}

export async function getCategories(env) {
  return withClient(env, async (client) => {
    const result = await client.query(
      "SELECT DISTINCT award_month AS month FROM grants WHERE award_month IS NOT NULL ORDER BY award_month",
    );
    return result.rows.map((row) => row.month).filter(Boolean);
  });
}

export async function getFundPrograms(env) {
  return withClient(env, async (client) => {
    const result = await client.query(`
      SELECT fund_program_name AS name
      FROM grants
      WHERE fund_program_name IS NOT NULL AND trim(fund_program_name) <> ''
      GROUP BY fund_program_name
      ORDER BY count(*) DESC, fund_program_name ASC
    `);
    return result.rows.map((row) => row.name).filter(Boolean);
  });
}
