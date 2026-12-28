'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { isAppError } from '@laundro/kernel';
import type { AssetQrLookupResult, TicketSeverity } from '@laundro/mod-asset';
import type { SupplyLevel } from '@laundro/mod-ops';
import { container } from '@/lib/container';
import { sanitizeMaidNextPath } from '@/lib/maid-redirect';
import {
  clearSessionCookie,
  requireTenantContextOrThrow,
  setMaidSessionCookie,
} from '@/lib/session';

export interface MaidActionState {
  error?: string;
  success?: string;
}

function formatError(error: unknown, fallback: string): string {
  if (isAppError(error)) {
    return error.message;
  }
  return fallback;
}

export async function registerMaidFromInviteAction(
  _prevState: MaidActionState,
  formData: FormData
): Promise<MaidActionState> {
  const inviteToken = String(formData.get('inviteToken') ?? '').trim();
  const displayName = String(formData.get('displayName') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();
  const pin = String(formData.get('pin') ?? '').trim();

  const result = await container.org.registerMaidFromInvite({
    inviteToken,
    displayName,
    phone,
    pin,
  });

  if (result.isErr()) {
    return { error: result.error.message };
  }

  await setMaidSessionCookie(result.value.context, result.value.displayName);
  redirect('/maid');
}

export async function loginMaidByPinAction(
  _prevState: MaidActionState,
  formData: FormData
): Promise<MaidActionState> {
  const phone = String(formData.get('phone') ?? '').trim();
  const pin = String(formData.get('pin') ?? '').trim();
  const next = sanitizeMaidNextPath(String(formData.get('next') ?? ''));

  const result = await container.org.authenticateMaidByPin({ phone, pin });
  if (result.isErr()) {
    return { error: result.error.message };
  }

  await setMaidSessionCookie(result.value.context, result.value.displayName);
  redirect(next);
}

export async function lookupBranchByQrAction(qrToken: string): Promise<{
  branch?: {
    id: string;
    name: string;
    lat: number;
    lng: number;
    checkinRadiusMeters: number;
  };
  error?: string;
}> {
  try {
    const ctx = await requireTenantContextOrThrow();
    const result = await container.ops.resolveBranchByCheckinToken(ctx, qrToken);
    if (result.isErr()) {
      return { error: result.error.message };
    }
    return { branch: result.value };
  } catch (error) {
    return { error: formatError(error, 'Unable to look up branch QR code.') };
  }
}

export async function maidSignOutAction(): Promise<void> {
  await clearSessionCookie();
  redirect('/maid/login');
}

export async function checkInAction(input: {
  branchId?: string;
  checkinQrToken?: string;
  lat: number;
  lng: number;
  photoKey: string;
  overrideReason?: string;
}): Promise<MaidActionState> {
  try {
    const ctx = await requireTenantContextOrThrow();
    const result = await container.ops.checkIn(ctx, input);
    if (result.isErr()) {
      return { error: result.error.message };
    }
    revalidatePath('/maid');
    revalidatePath('/maid/checklist');
    return { success: `Checked in to ${result.value.branchName}.` };
  } catch (error) {
    return { error: formatError(error, 'Failed to check in.') };
  }
}

export async function quickCheckOutAction(input: {
  attendanceLogId: string;
  photoKey?: string | null;
}): Promise<MaidActionState> {
  try {
    const ctx = await requireTenantContextOrThrow();
    const result = await container.ops.checkOut(ctx, input);
    if (result.isErr()) {
      return { error: result.error.message };
    }
    revalidatePath('/maid');
    revalidatePath('/maid/checklist');
    return { success: 'Shift checked out.' };
  } catch (error) {
    return { error: formatError(error, 'Failed to check out.') };
  }
}

export async function submitShiftReportAction(input: {
  attendanceLogId: string;
  items: Array<{
    templateId: string;
    isChecked: boolean;
    photoKey?: string | null;
    note?: string | null;
  }>;
  waterMeter?: string | null;
  electricMeter?: string | null;
  gasLevel?: SupplyLevel | null;
  detergentLevel?: SupplyLevel | null;
  notes?: string | null;
  checkOutPhotoKey?: string | null;
}): Promise<MaidActionState> {
  try {
    const ctx = await requireTenantContextOrThrow();
    const result = await container.ops.submitShiftReport(ctx, input);
    if (result.isErr()) {
      return { error: result.error.message };
    }
    revalidatePath('/maid');
    revalidatePath('/maid/checklist');
    return { success: 'Shift report submitted and checked out.' };
  } catch (error) {
    return { error: formatError(error, 'Failed to submit shift report.') };
  }
}

export async function lookupAssetByQrAction(
  qrToken: string
): Promise<{ asset?: AssetQrLookupResult; error?: string }> {
  try {
    const ctx = await requireTenantContextOrThrow();
    const result = await container.asset.resolveAssetByQrToken(ctx, qrToken);
    if (result.isErr()) {
      return { error: result.error.message };
    }
    return { asset: result.value };
  } catch (error) {
    return { error: formatError(error, 'Unable to look up machine QR code.') };
  }
}

export async function createTicketAction(input: {
  branchId?: string | null;
  assetId?: string | null;
  qrToken?: string | null;
  title: string;
  description: string;
  severity: TicketSeverity;
  photoKeys: string[];
}): Promise<MaidActionState & { ticketId?: string }> {
  try {
    const ctx = await requireTenantContextOrThrow();
    const result = await container.asset.createTicket(ctx, input);
    if (result.isErr()) {
      return { error: result.error.message };
    }
    revalidatePath('/admin/tickets');
    revalidatePath('/admin/assets');
    return {
      success: 'Issue reported and alert sent.',
      ticketId: result.value.id,
    };
  } catch (error) {
    return { error: formatError(error, 'Failed to submit issue report.') };
  }
}
