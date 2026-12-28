import { z } from 'zod';
import { ForbiddenError, type TenantContext } from '@laundro/kernel';

export const assetCategorySchema = z.enum([
  'washer',
  'dryer',
  'coin_changer',
  'vending',
  'cctv',
  'other',
]);

export const assetStatusSchema = z.enum(['active', 'maintenance', 'retired']);

export type AssetCategory = z.infer<typeof assetCategorySchema>;
export type AssetStatus = z.infer<typeof assetStatusSchema>;

const optionalDateSchema = z
  .union([z.date(), z.string(), z.null(), z.undefined()])
  .transform((val): Date | null | 'INVALID' => {
    if (val === null || val === undefined) return null;
    if (val instanceof Date) return val;
    const trimmed = val.trim();
    if (!trimmed) return null;
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? 'INVALID' : parsed;
  })
  .refine((val): val is Date | null => val !== 'INVALID', {
    message: 'Invalid date value',
  });

export const createAssetSchema = z.object({
  branchId: z.string().uuid('Valid branchId is required'),
  code: z
    .string()
    .trim()
    .min(1, 'Asset code is required')
    .max(64, 'Asset code cannot exceed 64 characters')
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2, 'Asset name must be at least 2 characters').max(255),
  category: assetCategorySchema,
  brand: z.string().trim().max(100).optional().nullable(),
  model: z.string().trim().max(100).optional().nullable(),
  serialNo: z.string().trim().max(100).optional().nullable(),
  status: assetStatusSchema.default('active'),
  installedAt: optionalDateSchema.optional(),
  warrantyUntil: optionalDateSchema.optional(),
  vendorContact: z.string().trim().max(255).optional().nullable(),
});

export const updateAssetSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .transform((v) => v.toUpperCase())
    .optional(),
  name: z.string().trim().min(2).max(255).optional(),
  category: assetCategorySchema.optional(),
  brand: z.string().trim().max(100).optional().nullable(),
  model: z.string().trim().max(100).optional().nullable(),
  serialNo: z.string().trim().max(100).optional().nullable(),
  status: assetStatusSchema.optional(),
  installedAt: optionalDateSchema.optional(),
  warrantyUntil: optionalDateSchema.optional(),
  vendorContact: z.string().trim().max(255).optional().nullable(),
});

export type CreateAssetInput = z.input<typeof createAssetSchema>;
export type UpdateAssetInput = z.input<typeof updateAssetSchema>;

export interface Asset {
  id: string;
  orgId: string;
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
  createdAt: Date;
  updatedAt: Date;
}

export interface ListAssetsFilter {
  branchId?: string;
  status?: AssetStatus;
  category?: AssetCategory;
}

export function assertCanManageAssets(ctx: TenantContext): void {
  if (ctx.role !== 'owner' && ctx.role !== 'manager') {
    throw new ForbiddenError('Only owners or managers can modify assets.');
  }
}

export interface AssetRepositoryPort {
  listAssets(orgId: string, filter?: ListAssetsFilter): Promise<Asset[]>;
  findAssetById(orgId: string, assetId: string): Promise<Asset | null>;
  createAsset(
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
  ): Promise<Asset>;
  updateAsset(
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
  ): Promise<Asset | null>;
  deleteAsset(orgId: string, assetId: string): Promise<boolean>;
}
