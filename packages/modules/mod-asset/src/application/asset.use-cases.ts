import {
  AppError,
  NotFoundError,
  ValidationError,
  err,
  isAppError,
  ok,
  type Result,
  type TenantContext,
} from '@laundro/kernel';
import {
  assertCanManageAssets,
  createAssetSchema,
  updateAssetSchema,
  type Asset,
  type AssetRepositoryPort,
  type CreateAssetInput,
  type ListAssetsFilter,
  type UpdateAssetInput,
} from '../domain/asset.types.js';

function toAppError(error: unknown, fallbackMessage: string): AppError {
  if (isAppError(error)) {
    return error;
  }
  return new AppError('EXTERNAL_PROVIDER_ERROR', fallbackMessage, error);
}

function generateOpaqueQrToken(): string {
  return globalThis.crypto.randomUUID();
}

export interface AssetUseCasesDeps {
  repo: AssetRepositoryPort;
}

export function createAssetUseCases({ repo }: AssetUseCasesDeps) {
  return {
    async listAssets(
      ctx: TenantContext,
      filter?: ListAssetsFilter
    ): Promise<Result<Asset[], AppError>> {
      try {
        const rows = await repo.listAssets(ctx.orgId, filter);
        return ok(rows);
      } catch (error) {
        return err(toAppError(error, 'Failed to list assets.'));
      }
    },

    async getAssetById(
      ctx: TenantContext,
      assetId: string
    ): Promise<Result<Asset, AppError>> {
      if (!assetId.trim()) {
        return err(new ValidationError('assetId is required.'));
      }
      try {
        const asset = await repo.findAssetById(ctx.orgId, assetId);
        if (!asset) {
          return err(new NotFoundError('Asset not found.'));
        }
        return ok(asset);
      } catch (error) {
        return err(toAppError(error, 'Failed to load asset.'));
      }
    },

    async createAsset(
      ctx: TenantContext,
      input: CreateAssetInput
    ): Promise<Result<Asset, AppError>> {
      try {
        assertCanManageAssets(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      const parsed = createAssetSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid asset input', parsed.error)
        );
      }

      try {
        const asset = await repo.createAsset(ctx.orgId, {
          branchId: parsed.data.branchId,
          code: parsed.data.code,
          name: parsed.data.name,
          category: parsed.data.category,
          brand: parsed.data.brand || null,
          model: parsed.data.model || null,
          serialNo: parsed.data.serialNo || null,
          qrToken: generateOpaqueQrToken(),
          status: parsed.data.status,
          installedAt: parsed.data.installedAt ?? null,
          warrantyUntil: parsed.data.warrantyUntil ?? null,
          vendorContact: parsed.data.vendorContact || null,
        });
        return ok(asset);
      } catch (error) {
        return err(toAppError(error, 'Failed to create asset.'));
      }
    },

    async updateAsset(
      ctx: TenantContext,
      assetId: string,
      input: UpdateAssetInput
    ): Promise<Result<Asset, AppError>> {
      try {
        assertCanManageAssets(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      if (!assetId.trim()) {
        return err(new ValidationError('assetId is required.'));
      }

      const parsed = updateAssetSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid asset update input', parsed.error)
        );
      }

      try {
        const updated = await repo.updateAsset(ctx.orgId, assetId, {
          ...(parsed.data.code !== undefined ? { code: parsed.data.code } : {}),
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
          ...(parsed.data.brand !== undefined ? { brand: parsed.data.brand || null } : {}),
          ...(parsed.data.model !== undefined ? { model: parsed.data.model || null } : {}),
          ...(parsed.data.serialNo !== undefined ? { serialNo: parsed.data.serialNo || null } : {}),
          ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
          ...(parsed.data.installedAt !== undefined ? { installedAt: parsed.data.installedAt } : {}),
          ...(parsed.data.warrantyUntil !== undefined
            ? { warrantyUntil: parsed.data.warrantyUntil }
            : {}),
          ...(parsed.data.vendorContact !== undefined
            ? { vendorContact: parsed.data.vendorContact || null }
            : {}),
        });

        if (!updated) {
          return err(new NotFoundError('Asset not found.'));
        }
        return ok(updated);
      } catch (error) {
        return err(toAppError(error, 'Failed to update asset.'));
      }
    },

    async regenerateAssetQrToken(
      ctx: TenantContext,
      assetId: string
    ): Promise<Result<Asset, AppError>> {
      try {
        assertCanManageAssets(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      try {
        const updated = await repo.updateAsset(ctx.orgId, assetId, {
          qrToken: generateOpaqueQrToken(),
        });
        if (!updated) {
          return err(new NotFoundError('Asset not found.'));
        }
        return ok(updated);
      } catch (error) {
        return err(toAppError(error, 'Failed to regenerate asset QR token.'));
      }
    },

    async deleteAsset(
      ctx: TenantContext,
      assetId: string
    ): Promise<Result<{ deleted: boolean }, AppError>> {
      try {
        assertCanManageAssets(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      try {
        const deleted = await repo.deleteAsset(ctx.orgId, assetId);
        if (!deleted) {
          return err(new NotFoundError('Asset not found.'));
        }
        return ok({ deleted: true });
      } catch (error) {
        return err(toAppError(error, 'Failed to delete asset.'));
      }
    },
  };
}

export type AssetModule = ReturnType<typeof createAssetUseCases>;
