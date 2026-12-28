import { and, eq, type SQL } from 'drizzle-orm';
import { assets, createScopedRepo, type DbClient } from '@laundro/db';
import { ConflictError, ExternalProviderError, NotFoundError } from '@laundro/kernel';
import type {
  Asset,
  AssetCategory,
  AssetRepositoryPort,
  AssetStatus,
  ListAssetsFilter,
} from '../domain/asset.types.js';

function translatePgError(error: unknown, fallbackMessage: string): never {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : undefined;

  if (code === '23505') {
    throw new ConflictError(
      'An asset with this code already exists in the selected branch.',
      error
    );
  }
  if (code === '23503') {
    throw new NotFoundError('Referenced branch does not exist.', error);
  }

  throw new ExternalProviderError(fallbackMessage, error, { provider: 'postgres' });
}

export class DrizzleAssetRepository implements AssetRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async listAssets(orgId: string, filter?: ListAssetsFilter): Promise<Asset[]> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const conditions: SQL[] = [];
      if (filter?.branchId) {
        conditions.push(eq(assets.branchId, filter.branchId));
      }
      if (filter?.status) {
        conditions.push(eq(assets.status, filter.status));
      }
      if (filter?.category) {
        conditions.push(eq(assets.category, filter.category));
      }

      const where = conditions.length > 0 ? and(...conditions) : undefined;
      return await repo.findMany(assets, where);
    } catch (error) {
      translatePgError(error, 'Failed to list assets.');
    }
  }

  async findAssetById(orgId: string, assetId: string): Promise<Asset | null> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const row = await repo.findFirst(assets, eq(assets.id, assetId));
      return row ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to find asset.');
    }
  }

  async createAsset(
    orgId: string,
    data: {
      branchId: string;
      code: string;
      name: string;
      category: AssetCategory;
      brand: string | null;
      model: string | null;
      serialNo: string | null;
      qrToken: string;
      status: AssetStatus;
      installedAt: Date | null;
      warrantyUntil: Date | null;
      vendorContact: string | null;
    }
  ): Promise<Asset> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [created] = await repo.insert(assets, data);
      if (!created) {
        throw new ExternalProviderError('Failed to create asset record.');
      }
      return created;
    } catch (error) {
      translatePgError(error, 'Failed to create asset.');
    }
  }

  async updateAsset(
    orgId: string,
    assetId: string,
    data: Partial<{
      code: string;
      name: string;
      category: AssetCategory;
      brand: string | null;
      model: string | null;
      serialNo: string | null;
      qrToken: string;
      status: AssetStatus;
      installedAt: Date | null;
      warrantyUntil: Date | null;
      vendorContact: string | null;
    }>
  ): Promise<Asset | null> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [updated] = await repo.update(
        assets,
        {
          ...data,
          updatedAt: new Date(),
        },
        eq(assets.id, assetId)
      );
      return updated ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to update asset.');
    }
  }

  async deleteAsset(orgId: string, assetId: string): Promise<boolean> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const deleted = await repo.delete(assets, eq(assets.id, assetId));
      return deleted.length > 0;
    } catch (error) {
      translatePgError(error, 'Failed to delete asset.');
    }
  }
}
