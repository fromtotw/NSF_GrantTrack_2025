import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "@shared/schema";

neonConfig.webSocketConstructor = ws;

let mirrorPool: Pool | undefined;
let mirrorDb: ReturnType<typeof drizzle<typeof schema>> | undefined;
let mirrorValidation: Promise<void> | undefined;
let warnedMissingUrl = false;
const allowAdminRole =
  process.env.NEON_GRANT_SYNC_ALLOW_ADMIN === "true";

async function validateMirrorRole(pool: Pool): Promise<void> {
  const result = await pool.query<{
    isSuperuser: boolean;
    canCreateRoles: boolean;
    canCreateDatabases: boolean;
    bypassesRowSecurity: boolean;
    currentBranchId: string | null;
    currentDatabase: string;
    canCreatePublicObjects: boolean;
    isNeonSuperuserMember: boolean;
    isDatabaseOwnerMember: boolean;
    hasUnexpectedPublicTablePrivileges: boolean;
    canReadGrants: boolean;
    canInsertGrants: boolean;
    canUpdateGrants: boolean;
    canDeleteGrants: boolean;
    canTruncateGrants: boolean;
    canReadMeta: boolean;
    canInsertMeta: boolean;
    canUpdateMeta: boolean;
    canDeleteMeta: boolean;
    canTruncateMeta: boolean;
  }>(`
    SELECT
      role.rolsuper AS "isSuperuser",
      role.rolcreaterole AS "canCreateRoles",
      role.rolcreatedb AS "canCreateDatabases",
      role.rolbypassrls AS "bypassesRowSecurity",
      current_setting('neon.branch_id', true) AS "currentBranchId",
      current_database() AS "currentDatabase",
      has_schema_privilege(current_user, 'public', 'CREATE') AS "canCreatePublicObjects",
      pg_has_role(current_user, 'neon_superuser', 'member') AS "isNeonSuperuserMember",
      pg_has_role(current_user, 'neondb_owner', 'member') AS "isDatabaseOwnerMember",
      EXISTS (
        SELECT 1
        FROM pg_class AS relation
        JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
        WHERE namespace.nspname = 'public'
          AND relation.relkind IN ('r', 'p', 'v', 'm', 'f')
          AND relation.relname NOT IN ('grants', 'app_meta')
          AND has_table_privilege(
            current_user,
            relation.oid,
            'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'
          )
      ) AS "hasUnexpectedPublicTablePrivileges",
      has_table_privilege(current_user, 'public.grants', 'SELECT') AS "canReadGrants",
      has_table_privilege(current_user, 'public.grants', 'INSERT') AS "canInsertGrants",
      has_table_privilege(current_user, 'public.grants', 'UPDATE') AS "canUpdateGrants",
      has_table_privilege(current_user, 'public.grants', 'DELETE') AS "canDeleteGrants",
      has_table_privilege(current_user, 'public.grants', 'TRUNCATE') AS "canTruncateGrants",
      has_table_privilege(current_user, 'public.app_meta', 'SELECT') AS "canReadMeta",
      has_table_privilege(current_user, 'public.app_meta', 'INSERT') AS "canInsertMeta",
      has_table_privilege(current_user, 'public.app_meta', 'UPDATE') AS "canUpdateMeta",
      has_table_privilege(current_user, 'public.app_meta', 'DELETE') AS "canDeleteMeta",
      has_table_privilege(current_user, 'public.app_meta', 'TRUNCATE') AS "canTruncateMeta"
    FROM pg_roles AS role
    WHERE role.rolname = current_user
  `);

  const role = result.rows[0];
  const expectedBranchId = process.env.NEON_GRANT_SYNC_EXPECTED_BRANCH_ID;
  const hasRequiredPrivileges =
    role &&
    role.canReadGrants &&
    role.canInsertGrants &&
    role.canReadMeta &&
    role.canInsertMeta &&
    role.canUpdateMeta;
  const isLeastPrivilege =
    expectedBranchId &&
    role?.currentBranchId === expectedBranchId &&
    role?.currentDatabase === "neondb" &&
    hasRequiredPrivileges &&
    !role.isSuperuser &&
    !role.canCreateRoles &&
    !role.canCreateDatabases &&
    !role.bypassesRowSecurity &&
    !role.canCreatePublicObjects &&
    !role.isNeonSuperuserMember &&
    !role.isDatabaseOwnerMember &&
    !role.hasUnexpectedPublicTablePrivileges &&
    !role.canUpdateGrants &&
    !role.canDeleteGrants &&
    !role.canTruncateGrants &&
    !role.canDeleteMeta &&
    !role.canTruncateMeta;

  const isExpectedTarget =
    Boolean(expectedBranchId) &&
    role?.currentBranchId === expectedBranchId &&
    role?.currentDatabase === "neondb";

  if (
    !isExpectedTarget ||
    !hasRequiredPrivileges ||
    (!isLeastPrivilege && !allowAdminRole)
  ) {
    throw new Error(
      "Neon grant mirroring requires the configured target branch and an approved database role.",
    );
  }

  if (!isLeastPrivilege && allowAdminRole) {
    console.warn(
      "Neon grant mirroring is using an approved high-privilege connection; only grant-mirroring code should use it.",
    );
  }
}

export async function getNeonGrantMirrorDb() {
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
    mirrorValidation = validateMirrorRole(mirrorPool).catch(async () => {
      const pool = mirrorPool;
      mirrorPool = undefined;
      mirrorDb = undefined;
      mirrorValidation = undefined;
      await pool?.end();
      throw new Error(
        "Neon grant mirroring is blocked until NEON_GRANT_SYNC_DATABASE_URL uses a narrowly scoped role.",
      );
    });
  }

  await mirrorValidation;
  return mirrorDb;
}

export async function closeNeonGrantMirrorDb(): Promise<void> {
  const pool = mirrorPool;
  mirrorPool = undefined;
  mirrorDb = undefined;
  mirrorValidation = undefined;
  await pool?.end();
}
