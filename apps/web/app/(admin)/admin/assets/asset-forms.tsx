'use client';

import { useActionState, useState } from 'react';
import type { Asset, AssetCategory, AssetStatus } from '@laundro/mod-asset';
import type { Branch } from '@laundro/mod-org';
import {
  createAssetAction,
  deleteAssetAction,
  regenerateAssetQrAction,
  updateAssetAction,
  type ActionState,
} from '../actions';

const INITIAL_STATE: ActionState = {};

const CATEGORY_LABELS: Record<AssetCategory, string> = {
  washer: 'Washer',
  dryer: 'Dryer',
  coin_changer: 'Coin Changer',
  vending: 'Vending',
  cctv: 'CCTV',
  other: 'Other',
};

const STATUS_STYLES: Record<AssetStatus, string> = {
  active: 'bg-[#E9F3F0] text-[#2D5A52]',
  maintenance: 'bg-[#FBF3E4] text-[#8C6126]',
  retired: 'bg-[#F0EFEA] text-[#646B73]',
};

function formatDateInput(value: Date | null): string {
  if (!value) return '';
  return new Date(value).toISOString().slice(0, 10);
}

export function CreateAssetForm({
  branches,
  defaultBranchId,
}: {
  branches: Branch[];
  defaultBranchId?: string;
}) {
  const [state, dispatch, isPending] = useActionState(createAssetAction, INITIAL_STATE);

  return (
    <section className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
      <h2 className="text-base font-semibold text-[#2D3136]">Register Machine / Asset</h2>
      <p className="mt-0.5 text-xs text-[#646B73]">
        Asset code must be unique per branch (e.g. W-01, D-02). A unique QR token is
        generated automatically.
      </p>

      {state.error && (
        <div className="mt-4 rounded-xl border border-[#E8C5C5] bg-[#FDF6F6] px-4 py-2.5 text-sm text-[#8F3B3B]">
          {state.error}
        </div>
      )}
      {state.success && (
        <div className="mt-4 rounded-xl border border-[#C6DDD8] bg-[#F2F8F6] px-4 py-2.5 text-sm text-[#2D5A52]">
          {state.success}
        </div>
      )}

      <form action={dispatch} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="asset-branch" className="block text-xs font-medium text-[#646B73]">
            Branch *
          </label>
          <select
            id="asset-branch"
            name="branchId"
            required
            defaultValue={defaultBranchId ?? branches[0]?.id ?? ''}
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="asset-code" className="block text-xs font-medium text-[#646B73]">
            Machine Code *
          </label>
          <input
            id="asset-code"
            name="code"
            type="text"
            required
            placeholder="W-01"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm uppercase text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="asset-name" className="block text-xs font-medium text-[#646B73]">
            Display Name *
          </label>
          <input
            id="asset-name"
            name="name"
            type="text"
            required
            placeholder="Washer 14kg #1"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="asset-category"
            className="block text-xs font-medium text-[#646B73]"
          >
            Category *
          </label>
          <select
            id="asset-category"
            name="category"
            defaultValue="washer"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          >
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="asset-brand" className="block text-xs font-medium text-[#646B73]">
            Brand
          </label>
          <input
            id="asset-brand"
            name="brand"
            type="text"
            placeholder="Speed Queen"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="asset-model" className="block text-xs font-medium text-[#646B73]">
            Model
          </label>
          <input
            id="asset-model"
            name="model"
            type="text"
            placeholder="SFNNCASP"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="asset-serial" className="block text-xs font-medium text-[#646B73]">
            Serial No.
          </label>
          <input
            id="asset-serial"
            name="serialNo"
            type="text"
            placeholder="SN-2026-001"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="asset-warranty"
            className="block text-xs font-medium text-[#646B73]"
          >
            Warranty Until
          </label>
          <input
            id="asset-warranty"
            name="warrantyUntil"
            type="date"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="asset-vendor" className="block text-xs font-medium text-[#646B73]">
            Technician / Vendor Contact
          </label>
          <input
            id="asset-vendor"
            name="vendorContact"
            type="text"
            placeholder="Khun Tee Service — 089-xxx-xxxx"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="asset-status" className="block text-xs font-medium text-[#646B73]">
            Status
          </label>
          <select
            id="asset-status"
            name="status"
            defaultValue="active"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          >
            <option value="active">Active</option>
            <option value="maintenance">Maintenance</option>
            <option value="retired">Retired</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-lg bg-[#3B6E6C] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#315C5A] disabled:opacity-60"
          >
            {isPending ? 'Adding...' : 'Add Asset'}
          </button>
        </div>
      </form>
    </section>
  );
}

export function AssetCard({
  asset,
  branchName,
}: {
  asset: Asset;
  branchName: string;
}) {
  const [editing, setEditing] = useState(false);
  const [state, dispatch, isPending] = useActionState(updateAssetAction, INITIAL_STATE);

  return (
    <article className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-[#F2F2EE] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#2D3136]">
              {asset.code}
            </span>
            <h3 className="text-base font-semibold text-[#2D3136]">{asset.name}</h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[asset.status]}`}
            >
              {asset.status}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#646B73]">
            <span>Branch: {branchName}</span>
            <span>Category: {CATEGORY_LABELS[asset.category]}</span>
            {(asset.brand || asset.model) && (
              <span>
                Model: {[asset.brand, asset.model].filter(Boolean).join(' ')}
              </span>
            )}
            {asset.serialNo && <span>S/N: {asset.serialNo}</span>}
            {asset.warrantyUntil && (
              <span>Warranty: {formatDateInput(asset.warrantyUntil)}</span>
            )}
            {asset.vendorContact && <span>Vendor: {asset.vendorContact}</span>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="rounded-lg border border-[#E6E5E0] bg-[#FAFAF8] px-3 py-1.5 text-xs font-medium text-[#2D3136] transition hover:bg-[#F2F2EE]"
          >
            {editing ? 'Close' : 'Edit'}
          </button>
        </div>
      </div>

      {editing && (
        <div className="mt-5 border-t border-[#EFEFEA] pt-5">
          {state.error && (
            <div className="mb-3 rounded-xl border border-[#E8C5C5] bg-[#FDF6F6] px-4 py-2 text-xs text-[#8F3B3B]">
              {state.error}
            </div>
          )}
          {state.success && (
            <div className="mb-3 rounded-xl border border-[#C6DDD8] bg-[#F2F8F6] px-4 py-2 text-xs text-[#2D5A52]">
              {state.success}
            </div>
          )}

          <form action={dispatch} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input type="hidden" name="assetId" value={asset.id} />

            <div>
              <label className="block text-xs font-medium text-[#646B73]">Code</label>
              <input
                name="code"
                type="text"
                required
                defaultValue={asset.code}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#646B73]">Name</label>
              <input
                name="name"
                type="text"
                required
                defaultValue={asset.name}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#646B73]">Category</label>
              <select
                name="category"
                defaultValue={asset.category}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              >
                {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#646B73]">Status</label>
              <select
                name="status"
                defaultValue={asset.status}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              >
                <option value="active">Active</option>
                <option value="maintenance">Maintenance</option>
                <option value="retired">Retired</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#646B73]">Brand</label>
              <input
                name="brand"
                type="text"
                defaultValue={asset.brand ?? ''}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#646B73]">Model</label>
              <input
                name="model"
                type="text"
                defaultValue={asset.model ?? ''}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#646B73]">Serial No.</label>
              <input
                name="serialNo"
                type="text"
                defaultValue={asset.serialNo ?? ''}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#646B73]">
                Warranty Until
              </label>
              <input
                name="warrantyUntil"
                type="date"
                defaultValue={formatDateInput(asset.warrantyUntil)}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[#646B73]">
                Vendor Contact
              </label>
              <input
                name="vendorContact"
                type="text"
                defaultValue={asset.vendorContact ?? ''}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              />
            </div>

            <div className="flex items-end justify-end">
              <button
                type="submit"
                disabled={isPending}
                className="w-full rounded-lg bg-[#3B6E6C] px-4 py-1.5 text-xs font-medium text-white transition hover:bg-[#315C5A] disabled:opacity-60"
              >
                {isPending ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#F2F2EE] pt-3">
            <form action={regenerateAssetQrAction}>
              <input type="hidden" name="assetId" value={asset.id} />
              <input type="hidden" name="branchId" value={asset.branchId} />
              <button
                type="submit"
                className="text-xs font-medium text-[#646B73] underline underline-offset-2 transition hover:text-[#2D3136]"
              >
                Regenerate QR Token
              </button>
            </form>

            <form action={deleteAssetAction}>
              <input type="hidden" name="assetId" value={asset.id} />
              <input type="hidden" name="branchId" value={asset.branchId} />
              <button
                type="submit"
                className="text-xs font-medium text-[#9B4A4A] underline underline-offset-2 transition hover:text-[#7A3535]"
              >
                Delete Asset
              </button>
            </form>
          </div>
        </div>
      )}
    </article>
  );
}
