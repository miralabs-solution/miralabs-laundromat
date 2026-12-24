import { and, eq, type SQL } from 'drizzle-orm';
import type { AnyPgColumn, PgInsertValue, PgTable, PgUpdateSetSource } from 'drizzle-orm/pg-core';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { ValidationError } from '@laundro/kernel';
import * as schema from './schema.js';

export type DbSchema = typeof schema;
export type DbClient = PostgresJsDatabase<DbSchema>;

export function createDbClient(connectionString: string): DbClient {
  if (!connectionString.trim()) {
    throw new ValidationError('DATABASE_URL must be a non-empty connection string.');
  }
  const isLocal =
    connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
  const queryClient = postgres(connectionString, {
    prepare: false,
    ssl: isLocal ? false : 'require',
    max: 5,
    idle_timeout: 20,
    connect_timeout: 15,
  });
  return drizzle(queryClient, { schema });
}

export type TenantScopedTable = PgTable & {
  orgId: AnyPgColumn;
};

export function createScopedRepo(db: DbClient, orgId: string) {
  if (!orgId.trim()) {
    throw new ValidationError('orgId is required to create a tenant-scoped repository.');
  }

  const scopeWhere = <TTable extends TenantScopedTable>(table: TTable, extra?: SQL): SQL => {
    const tenantCondition = eq(table.orgId, orgId);
    if (!extra) {
      return tenantCondition;
    }
    return and(tenantCondition, extra) ?? tenantCondition;
  };

  function forTable<TTable extends TenantScopedTable>(table: TTable) {
    return {
      findMany: async (where?: SQL): Promise<TTable['$inferSelect'][]> => {
        const rows = await db
          .select()
          .from(table as PgTable)
          .where(scopeWhere(table, where));
        return rows as TTable['$inferSelect'][];
      },

      findFirst: async (where?: SQL): Promise<TTable['$inferSelect'] | undefined> => {
        const rows = await db
          .select()
          .from(table as PgTable)
          .where(scopeWhere(table, where))
          .limit(1);
        return rows[0] as TTable['$inferSelect'] | undefined;
      },

      insert: async (
        values: Omit<TTable['$inferInsert'], 'orgId'>
      ): Promise<TTable['$inferSelect'][]> => {
        const scopedValues = {
          ...(values as Record<string, unknown>),
          orgId,
        } as PgInsertValue<TTable>;
        const rows = await db.insert(table).values(scopedValues).returning();
        return rows as TTable['$inferSelect'][];
      },

      update: async (
        values: Omit<PgUpdateSetSource<TTable>, 'orgId'>,
        where: SQL
      ): Promise<TTable['$inferSelect'][]> => {
        const { orgId: _ignored, ...safeValues } = values as Record<string, unknown>;
        void _ignored;
        const rows = await db
          .update(table)
          .set(safeValues as PgUpdateSetSource<TTable>)
          .where(scopeWhere(table, where))
          .returning();
        return rows as TTable['$inferSelect'][];
      },

      delete: async (where: SQL): Promise<TTable['$inferSelect'][]> => {
        const rows = await db
          .delete(table)
          .where(scopeWhere(table, where))
          .returning();
        return rows as TTable['$inferSelect'][];
      },
    };
  }

  return {
    orgId,
    scopeWhere,
    forTable,
    findMany: <TTable extends TenantScopedTable>(table: TTable, where?: SQL) =>
      forTable(table).findMany(where),
    findFirst: <TTable extends TenantScopedTable>(table: TTable, where?: SQL) =>
      forTable(table).findFirst(where),
    insert: <TTable extends TenantScopedTable>(
      table: TTable,
      values: Omit<TTable['$inferInsert'], 'orgId'>
    ) => forTable(table).insert(values),
    update: <TTable extends TenantScopedTable>(
      table: TTable,
      values: Omit<PgUpdateSetSource<TTable>, 'orgId'>,
      where: SQL
    ) => forTable(table).update(values, where),
    delete: <TTable extends TenantScopedTable>(table: TTable, where: SQL) =>
      forTable(table).delete(where),
  };
}

export type ScopedRepo = ReturnType<typeof createScopedRepo>;
