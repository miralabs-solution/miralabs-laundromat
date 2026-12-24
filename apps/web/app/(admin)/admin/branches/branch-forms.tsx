'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import type { Branch } from '@laundro/mod-org';
import {
  createBranchAction,
  createOrganizationAction,
  regenerateBranchQrAction,
  updateBranchAction,
  type ActionState,
} from '../actions';

const INITIAL_STATE: ActionState = {};

export function CreateOrganizationForm({
  defaultDisplayName,
  defaultPhone,
}: {
  defaultDisplayName?: string;
  defaultPhone?: string;
}) {
  const [state, dispatch, isPending] = useActionState(
    createOrganizationAction,
    INITIAL_STATE
  );

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-[#E6E5E0] bg-white p-8 shadow-xs">
      <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
        First-Time Setup
      </p>
      <h1 className="mt-1 text-xl font-semibold text-[#2D3136]">
        Create your laundromat organization
      </h1>
      <p className="mt-1 text-sm text-[#646B73]">
        Your organization isolates all branches, machines, and operational records.
      </p>

      {state.error && (
        <div className="mt-4 rounded-xl border border-[#E8C5C5] bg-[#FDF6F6] px-4 py-3 text-sm text-[#8F3B3B]">
          {state.error}
        </div>
      )}

      <form action={dispatch} className="mt-6 space-y-4">
        <div>
          <label htmlFor="org-name" className="block text-xs font-medium text-[#646B73]">
            Organization / Brand Name
          </label>
          <input
            id="org-name"
            name="name"
            type="text"
            required
            placeholder="MiraWash Laundromat"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="owner-name"
              className="block text-xs font-medium text-[#646B73]"
            >
              Owner Display Name
            </label>
            <input
              id="owner-name"
              name="ownerDisplayName"
              type="text"
              required
              defaultValue={defaultDisplayName ?? ''}
              placeholder="Somchai Jaidee"
              className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
            />
          </div>
          <div>
            <label
              htmlFor="owner-phone"
              className="block text-xs font-medium text-[#646B73]"
            >
              Owner Phone
            </label>
            <input
              id="owner-phone"
              name="ownerPhone"
              type="tel"
              required
              defaultValue={defaultPhone ?? ''}
              placeholder="0812345678"
              className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-lg bg-[#3B6E6C] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#315C5A] disabled:opacity-60"
        >
          {isPending ? 'Creating organization...' : 'Create Organization'}
        </button>
      </form>
    </div>
  );
}

export function CreateBranchForm() {
  const [state, dispatch, isPending] = useActionState(createBranchAction, INITIAL_STATE);

  return (
    <section className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
      <h2 className="text-base font-semibold text-[#2D3136]">Add New Branch</h2>
      <p className="mt-0.5 text-xs text-[#646B73]">
        Configure geofence GPS coordinates and check-in radius (minimum 10m). A unique
        check-in QR token is generated automatically.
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

      <form action={dispatch} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor="branch-name" className="block text-xs font-medium text-[#646B73]">
            Branch Name *
          </label>
          <input
            id="branch-name"
            name="name"
            type="text"
            required
            placeholder="Sukhumvit 71"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="branch-address"
            className="block text-xs font-medium text-[#646B73]"
          >
            Address
          </label>
          <input
            id="branch-address"
            name="address"
            type="text"
            placeholder="123 Pridi Banomyong, Watthana, Bangkok"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="branch-lat" className="block text-xs font-medium text-[#646B73]">
            Latitude (GPS) *
          </label>
          <input
            id="branch-lat"
            name="lat"
            type="number"
            step="0.0000001"
            min="-90"
            max="90"
            required
            placeholder="13.7367170"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="branch-lng" className="block text-xs font-medium text-[#646B73]">
            Longitude (GPS) *
          </label>
          <input
            id="branch-lng"
            name="lng"
            type="number"
            step="0.0000001"
            min="-180"
            max="180"
            required
            placeholder="100.5231860"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="branch-radius"
            className="block text-xs font-medium text-[#646B73]"
          >
            Check-in Radius (m) *
          </label>
          <input
            id="branch-radius"
            name="checkinRadiusMeters"
            type="number"
            min={10}
            max={5000}
            defaultValue={100}
            required
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="branch-telegram"
            className="block text-xs font-medium text-[#646B73]"
          >
            Telegram Chat ID (Optional)
          </label>
          <input
            id="branch-telegram"
            name="telegramChatId"
            type="text"
            placeholder="-1001234567890"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-lg bg-[#3B6E6C] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#315C5A] disabled:opacity-60"
          >
            {isPending ? 'Saving...' : 'Add Branch'}
          </button>
        </div>
      </form>
    </section>
  );
}

export function BranchCard({ branch }: { branch: Branch }) {
  const [editing, setEditing] = useState(false);
  const [state, dispatch, isPending] = useActionState(updateBranchAction, INITIAL_STATE);

  return (
    <article className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-semibold text-[#2D3136]">{branch.name}</h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                branch.isActive
                  ? 'bg-[#E9F3F0] text-[#2D5A52]'
                  : 'bg-[#F0EFEA] text-[#646B73]'
              }`}
            >
              {branch.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
          {branch.address && (
            <p className="mt-1 text-sm text-[#646B73]">{branch.address}</p>
          )}
          <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#646B73]">
            <span>
              GPS: <strong className="font-medium text-[#2D3136]">{branch.lat}, {branch.lng}</strong>
            </span>
            <span>
              Radius: <strong className="font-medium text-[#2D3136]">{branch.checkinRadiusMeters} m</strong>
            </span>
            <span>
              QR Token:{' '}
              <code className="rounded bg-[#F2F2EE] px-1.5 py-0.5 text-[11px] text-[#2D3136]">
                {branch.checkinQrToken.slice(0, 8)}...
              </code>
            </span>
            {branch.telegramChatId && (
              <span>
                Telegram: <strong className="font-medium text-[#2D3136]">{branch.telegramChatId}</strong>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/assets?branchId=${branch.id}`}
            className="rounded-lg border border-[#E6E5E0] bg-[#FAFAF8] px-3 py-1.5 text-xs font-medium text-[#2D3136] transition hover:bg-[#F2F2EE]"
          >
            Assets
          </Link>
          <Link
            href={`/admin/branches/${branch.id}/qr-print`}
            className="rounded-lg bg-[#3B6E6C] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#315C5A]"
          >
            Print QR Sheet
          </Link>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="rounded-lg border border-[#E6E5E0] bg-white px-3 py-1.5 text-xs font-medium text-[#646B73] transition hover:text-[#2D3136]"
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

          <form action={dispatch} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input type="hidden" name="branchId" value={branch.id} />

            <div>
              <label className="block text-xs font-medium text-[#646B73]">Name</label>
              <input
                name="name"
                type="text"
                required
                defaultValue={branch.name}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#646B73]">Address</label>
              <input
                name="address"
                type="text"
                defaultValue={branch.address ?? ''}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#646B73]">Latitude</label>
              <input
                name="lat"
                type="number"
                step="0.0000001"
                required
                defaultValue={branch.lat}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#646B73]">Longitude</label>
              <input
                name="lng"
                type="number"
                step="0.0000001"
                required
                defaultValue={branch.lng}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#646B73]">
                Check-in Radius (m)
              </label>
              <input
                name="checkinRadiusMeters"
                type="number"
                min={10}
                max={5000}
                required
                defaultValue={branch.checkinRadiusMeters}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#646B73]">
                Telegram Chat ID
              </label>
              <input
                name="telegramChatId"
                type="text"
                defaultValue={branch.telegramChatId ?? ''}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#646B73]">Status</label>
              <select
                name="isActive"
                defaultValue={branch.isActive ? 'true' : 'false'}
                className="mt-1 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-sm"
              >
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>

            <div className="flex items-end justify-end gap-2">
              <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-[#3B6E6C] px-4 py-1.5 text-xs font-medium text-white transition hover:bg-[#315C5A] disabled:opacity-60"
              >
                {isPending ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>

          <form action={regenerateBranchQrAction} className="mt-4 flex justify-end">
            <input type="hidden" name="branchId" value={branch.id} />
            <button
              type="submit"
              className="text-xs font-medium text-[#646B73] underline underline-offset-2 transition hover:text-[#2D3136]"
            >
              Regenerate Check-in QR Token
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
