import { Client } from "pg";

const NSF_API_URL = "https://api.nsf.gov/services/v1/awards.json";
const FETCH_DAYS = 7;
const RESULTS_PER_PAGE = 25;
const MAX_PAGES = 200;
const INSERT_BATCH_SIZE = 100;
const MIN_REFRESH_INTERVAL_MS = 72 * 60 * 60 * 1000;

const PRINT_FIELDS = [
  "id",
  "agency",
  "title",
  "abstractText",
  "awardeeCity",
  "awardeeName",
  "awardeeStateCode",
  "awardeeZipCode",
  "date",
  "startDate",
  "expDate",
  "fundsObligatedAmt",
  "estimatedTotalAmt",
  "piFirstName",
  "piLastName",
  "piEmail",
  "fundProgramName",
  "cfdaNumber",
  "transType",
  "perfCity",
  "perfStateCode",
  "perfLocation",
  "coPDPI",
  "poName",
  "poEmail",
  "poPhone",
  "primaryProgram",
].join(",");

const GRANT_COLUMNS = [
  "id",
  "agency",
  "title",
  "abstract_text",
  "awardee_city",
  "awardee_name",
  "awardee_state_code",
  "awardee_zip_code",
  "date",
  "start_date",
  "exp_date",
  "funds_obligated_amt",
  "estimated_total_amt",
  "pi_first_name",
  "pi_last_name",
  "pi_email",
  "fund_program_name",
  "cfda_number",
  "trans_type",
  "perf_city",
  "perf_state_code",
  "perf_location",
  "co_pd_pi",
  "po_name",
  "po_email",
  "po_phone",
  "primary_program",
  "fetched_at",
  "category",
  "file_category",
  "award_date",
  "funds_amount",
  "award_month",
];

function categoryForAward(award) {
  const fundProgram = award.fundProgramName || "";
  const allText = [
    fundProgram,
    award.primaryProgram || "",
    award.title || "",
    award.abstractText || "",
  ]
    .join(" ")
    .toLowerCase();
  const checks = [
    [
      "Computer & Information Science",
      "computer_science",
      [
        "computer",
        "information",
        "cyberspace",
        "cybersecurity",
        "networking",
        "software",
        "hardware",
        "algorithmic",
        "computational",
      ],
      ["CI", "CISE"],
    ],
    [
      "Biological Sciences",
      "biological_sciences",
      [
        "biological",
        "bio",
        "ecology",
        "evolution",
        "genetics",
        "molecular",
        "cellular",
        "organism",
        "biodiversity",
        "neuroscience",
      ],
      [],
    ],
    [
      "Engineering",
      "engineering",
      [
        "engineering",
        "engineer",
        "manufacturing",
        "materials",
        "mechanical",
        "electrical",
        "civil",
        "chemical engineering",
      ],
      ["EPMD", "CMMI"],
    ],
    [
      "Mathematical Sciences",
      "mathematical_sciences",
      [
        "mathematical",
        "mathematics",
        "algebra",
        "geometry",
        "analysis",
        "statistics",
        "probability",
      ],
      ["APPLIED MATHEMATICS", "GEOMETRIC ANALYSIS", "ANALYSIS PROGRAM"],
    ],
    [
      "Chemistry",
      "chemistry",
      [
        "chemistry",
        "chemical",
        "catalysis",
        "synthesis",
        "reaction",
        "molecules",
      ],
      ["CHE", "Chemical"],
    ],
    [
      "Physical Sciences",
      "physical_sciences",
      [
        "physics",
        "physical",
        "astronomy",
        "quantum",
        "atomic",
        "materials research",
        "condensed matter",
        "optics",
      ],
      [],
    ],
    [
      "Geosciences",
      "geosciences",
      [
        "geoscience",
        "geology",
        "atmospheric",
        "oceanography",
        "earth",
        "climate",
        "hydrology",
      ],
      ["GEO"],
    ],
    [
      "Social Sciences",
      "social_sciences",
      [
        "social",
        "psychology",
        "anthropology",
        "sociology",
        "economics",
        "political",
        "linguistics",
        "behavioral",
        "cultural",
        "society",
      ],
      [],
    ],
    [
      "Education",
      "education",
      [
        "education",
        "teaching",
        "learning",
        "student",
        "curriculum",
        "pedagogy",
      ],
      ["IUSE", "Advanced Tech Education", "TwoYear College", "I-Corps"],
    ],
    [
      "Environmental Sciences",
      "environmental_sciences",
      [
        "environmental",
        "environment",
        "sustainability",
        "conservation",
        "pollution",
        "renewable",
        "green technology",
      ],
      ["EnvE"],
    ],
  ];

  let category = "Other";
  let fileCategory = "other";
  for (const [label, slug, textTerms, programTerms] of checks) {
    if (
      textTerms.some((term) => allText.includes(term)) ||
      programTerms.some((term) => fundProgram.includes(term))
    ) {
      category = label;
      fileCategory = slug;
      break;
    }
  }

  const state = (award.awardeeStateCode || "UNKNOWN").toLowerCase();
  return { category, fileCategory: `${fileCategory}_${state}` };
}

function awardDateAndMonth(value) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value || "");
  if (!match) return { awardDate: null, awardMonth: null };

  const month = Number(match[1]);
  const day = Number(match[2]);
  const year = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return { awardDate: null, awardMonth: null };
  }

  return {
    awardDate: parsed.toISOString(),
    awardMonth: `${year}-${String(month).padStart(2, "0")}`,
  };
}

function amountAsNumber(value) {
  const parsed = Number.parseInt(
    String(value || "0").replace(/[^\d]/g, ""),
    10,
  );
  return Number.isSafeInteger(parsed) ? parsed : 0;
}

function normalizeAward(award, fetchedAt) {
  if (!award?.id || !award.title || !award.awardeeName) return null;

  const { category, fileCategory } = categoryForAward(award);
  const { awardDate, awardMonth } = awardDateAndMonth(award.date);
  return [
    String(award.id),
    award.agency || "NSF",
    award.title,
    award.abstractText || "",
    award.awardeeCity || "",
    award.awardeeName,
    award.awardeeStateCode || "",
    award.awardeeZipCode || "",
    award.date || "",
    award.startDate || "",
    award.expDate || "",
    award.fundsObligatedAmt || "0",
    award.estimatedTotalAmt || "0",
    award.piFirstName || "",
    award.piLastName || "",
    award.piEmail || "",
    award.fundProgramName || "",
    award.cfdaNumber || "",
    award.transType || "",
    award.perfCity || "",
    award.perfStateCode || "",
    award.perfLocation || "",
    award.coPDPI || "",
    award.poName || "",
    award.poEmail || "",
    award.poPhone || "",
    award.primaryProgram || "",
    fetchedAt,
    category,
    fileCategory,
    awardDate,
    amountAsNumber(award.fundsObligatedAmt),
    awardMonth,
  ];
}

async function fetchRecentAwards(endDate = new Date(), days = FETCH_DAYS) {
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - days);
  const formatDate = (date) =>
    `${String(date.getUTCMonth() + 1).padStart(2, "0")}/${String(date.getUTCDate()).padStart(2, "0")}/${date.getUTCFullYear()}`;

  const awards = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const params = new URLSearchParams({
      dateStart: formatDate(startDate),
      dateEnd: formatDate(endDate),
      rpp: String(RESULTS_PER_PAGE),
      offset: String(page * RESULTS_PER_PAGE),
      printFields: PRINT_FIELDS,
    });
    const response = await fetch(`${NSF_API_URL}?${params}`, {
      headers: { "User-Agent": "NSF-Grant-Tracker/1.0" },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      throw new Error(`NSF API returned HTTP ${response.status}.`);
    }

    const payload = await response.json();
    const notification = payload?.response?.serviceNotification?.[0];
    if (notification) {
      throw new Error(
        `NSF API reported an error: ${notification.notificationMessage || "unknown error"}`,
      );
    }

    const pageAwards = payload?.response?.award;
    if (!Array.isArray(pageAwards)) {
      throw new Error("NSF API response did not contain an award list.");
    }
    awards.push(...pageAwards);
    if (pageAwards.length < RESULTS_PER_PAGE) return awards;
  }

  throw new Error(`NSF API exceeded the safety limit of ${MAX_PAGES} pages.`);
}

async function insertNewAwards(client, rows) {
  let insertedCount = 0;
  for (let start = 0; start < rows.length; start += INSERT_BATCH_SIZE) {
    const batch = rows.slice(start, start + INSERT_BATCH_SIZE);
    const params = [];
    const placeholders = batch.map((row) => {
      const rowPlaceholders = row.map((value) => {
        params.push(value);
        return `$${params.length}`;
      });
      return `(${rowPlaceholders.join(", ")})`;
    });
    const result = await client.query(
      `INSERT INTO public.grants (${GRANT_COLUMNS.join(", ")}) VALUES ${placeholders.join(", ")} ON CONFLICT (id) DO NOTHING RETURNING id`,
      params,
    );
    insertedCount += result.rows.length;
  }
  return insertedCount;
}

export async function refreshNeonGrants(env) {
  const connectionString = env.HYPERDRIVE?.connectionString;
  if (!connectionString)
    throw new Error("The Hyperdrive binding is not configured.");

  const client = new Client({ connectionString });
  await client.connect();
  try {
    const previousRefresh = await client.query(
      "SELECT value FROM public.app_meta WHERE key = $1 LIMIT 1",
      ["cloudflareGrantsLastRefresh"],
    );
    const previousRefreshTime = Date.parse(
      previousRefresh.rows[0]?.value || "",
    );
    const now = Date.now();
    if (
      Number.isFinite(previousRefreshTime) &&
      now - previousRefreshTime < MIN_REFRESH_INTERVAL_MS
    ) {
      return {
        skipped: true,
        reason: "Minimum refresh interval has not elapsed.",
        lastRefreshAt: new Date(previousRefreshTime).toISOString(),
      };
    }

    const fetchedAt = new Date(now).toISOString();
    const awards = await fetchRecentAwards();
    const rowsById = new Map();
    for (const award of awards) {
      const row = normalizeAward(award, fetchedAt);
      if (row) rowsById.set(row[0], row);
    }

    const insertedCount = await insertNewAwards(
      client,
      Array.from(rowsById.values()),
    );
    await client.query(
      `INSERT INTO public.app_meta (key, value, updated_at)
       VALUES ($1, $2, now()), ($3, $4, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [
        "grantsLastUpdated",
        fetchedAt,
        "cloudflareGrantsLastRefresh",
        fetchedAt,
      ],
    );
    return { fetchedCount: rowsById.size, insertedCount, updatedAt: fetchedAt };
  } finally {
    await client.end();
  }
}

export async function backfill(q) {
  const [job] = await q(
    "update worker_jobs set run_after=now()+interval '10 minutes' where name='history' and (run_after is null or run_after<now()) returning cursor_date::text as day",
  );
  if (!job) return;
  const start = new Date(job.day + "T00:00:00Z");
  const end = new Date(Math.min(Date.now(), start.getTime() + 6 * 86400000));
  const awards = await fetchRecentAwards(
    end,
    Math.floor((end - start) / 86400000),
  );
  const rows = awards
    .map((a) => normalizeAward(a, new Date().toISOString()))
    .filter(Boolean);
  await insertNewAwards(
    { query: async (sql, args) => ({ rows: await q(sql, args) }) },
    rows,
  );
  await q(
    "update worker_jobs set cursor_date=cursor_date+7,run_after=null where name='history'",
  );
  await q(
    "delete from worker_jobs where name='history' and cursor_date>current_date",
  );
}
