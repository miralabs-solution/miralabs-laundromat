'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { isAppError } from '@laundro/kernel';
import type { AssetCategory, AssetStatus } from '@laundro/mod-asset';
import { container } from '@/lib/container';
import {
  clearSessionCookie,
  requireAdminContextOrThrow,
  resolveAuthenticatedUser,
  setSessionCookie,
} from '@/lib/session';

export interface ActionState {
  error?: string;
  success?: string;
}

function formatError(error: unknown, fallback: string): string {
  if (isAppError(error)) {
    return error.message;
  }
  return fallback;
}

export async function signInOwnerAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  try {
    const result = await container.auth.signInOwner({ email, password });
    await setSessionCookie(result.sessionToken);
  } catch (error) {
    return { error: formatError(error, 'Unable to sign in. Please check your credentials.') };
  }

  redirect('/admin/branches');
}

export async function signUpOwnerAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const displayName = String(formData.get('displayName') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  try {
    const result = await container.auth.signUpOwner({
      displayName,
      phone,
      email,
      password,
    });
    if (!result.sessionToken) {
      return {
        success: 'Account created. Please sign in with your email and password.',
      };
    }
    await setSessionCookie(result.sessionToken);
  } catch (error) {
    return { error: formatError(error, 'Unable to create owner account.') };
  }

  redirect('/admin/branches');
}

export async function signOutAction(): Promise<void> {
  await clearSessionCookie();
  redirect('/admin/login');
}

export async function createOrganizationAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const authUser = await resolveAuthenticatedUser();
  if (!authUser) {
    redirect('/admin/login');
  }

  const name = String(formData.get('name') ?? '').trim();
  const ownerDisplayName = String(
    formData.get('ownerDisplayName') ?? authUser.displayName ?? ''
  ).trim();
  const ownerPhone = String(formData.get('ownerPhone') ?? authUser.phone ?? '').trim();

  const result = await container.org.createOrganization(authUser.userId, {
    name,
    planTier: 'basic',
    ownerDisplayName,
    ownerPhone,
    ...(authUser.email ? { ownerEmail: authUser.email } : {}),
  });

  if (result.isErr()) {
    return { error: result.error.message };
  }

  revalidatePath('/admin/branches');
  return { success: `Organization "${result.value.organization.name}" created.` };
}

export async function createBranchAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const result = await container.org.createBranch(ctx, {
      name: String(formData.get('name') ?? ''),
      address: String(formData.get('address') ?? '') || null,
      lat: String(formData.get('lat') ?? ''),
      lng: String(formData.get('lng') ?? ''),
      checkinRadiusMeters: Number(formData.get('checkinRadiusMeters') ?? 100),
      telegramChatId: String(formData.get('telegramChatId') ?? '') || null,
    });

    if (result.isErr()) {
      return { error: result.error.message };
    }

    revalidatePath('/admin/branches');
    return { success: `Branch "${result.value.name}" added.` };
  } catch (error) {
    return { error: formatError(error, 'Failed to create branch.') };
  }
}

export async function updateBranchAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const branchId = String(formData.get('branchId') ?? '');
    const result = await container.org.updateBranch(ctx, branchId, {
      name: String(formData.get('name') ?? ''),
      address: String(formData.get('address') ?? '') || null,
      lat: String(formData.get('lat') ?? ''),
      lng: String(formData.get('lng') ?? ''),
      checkinRadiusMeters: Number(formData.get('checkinRadiusMeters') ?? 100),
      telegramChatId: String(formData.get('telegramChatId') ?? '') || null,
      isActive: formData.get('isActive') === 'true',
    });

    if (result.isErr()) {
      return { error: result.error.message };
    }

    revalidatePath('/admin/branches');
    revalidatePath(`/admin/branches/${branchId}/qr-print`);
    return { success: `Branch "${result.value.name}" updated.` };
  } catch (error) {
    return { error: formatError(error, 'Failed to update branch.') };
  }
}

export async function regenerateBranchQrAction(formData: FormData): Promise<void> {
  const ctx = await requireAdminContextOrThrow();
  const branchId = String(formData.get('branchId') ?? '');
  await container.org.regenerateBranchQrToken(ctx, branchId);
  revalidatePath('/admin/branches');
  revalidatePath(`/admin/branches/${branchId}/qr-print`);
}

export async function createAssetAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const result = await container.asset.createAsset(ctx, {
      branchId: String(formData.get('branchId') ?? ''),
      code: String(formData.get('code') ?? ''),
      name: String(formData.get('name') ?? ''),
      category: String(formData.get('category') ?? 'washer') as AssetCategory,
      brand: String(formData.get('brand') ?? '') || null,
      model: String(formData.get('model') ?? '') || null,
      serialNo: String(formData.get('serialNo') ?? '') || null,
      status: String(formData.get('status') ?? 'active') as AssetStatus,
      warrantyUntil: String(formData.get('warrantyUntil') ?? '') || null,
      vendorContact: String(formData.get('vendorContact') ?? '') || null,
    });

    if (result.isErr()) {
      return { error: result.error.message };
    }

    revalidatePath('/admin/assets');
    revalidatePath(`/admin/branches/${result.value.branchId}/qr-print`);
    return { success: `Asset "${result.value.code}" registered.` };
  } catch (error) {
    return { error: formatError(error, 'Failed to register asset.') };
  }
}

export async function updateAssetAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const assetId = String(formData.get('assetId') ?? '');
    const result = await container.asset.updateAsset(ctx, assetId, {
      code: String(formData.get('code') ?? ''),
      name: String(formData.get('name') ?? ''),
      category: String(formData.get('category') ?? 'washer') as AssetCategory,
      brand: String(formData.get('brand') ?? '') || null,
      model: String(formData.get('model') ?? '') || null,
      serialNo: String(formData.get('serialNo') ?? '') || null,
      status: String(formData.get('status') ?? 'active') as AssetStatus,
      warrantyUntil: String(formData.get('warrantyUntil') ?? '') || null,
      vendorContact: String(formData.get('vendorContact') ?? '') || null,
    });

    if (result.isErr()) {
      return { error: result.error.message };
    }

    revalidatePath('/admin/assets');
    revalidatePath(`/admin/branches/${result.value.branchId}/qr-print`);
    return { success: `Asset "${result.value.code}" updated.` };
  } catch (error) {
    return { error: formatError(error, 'Failed to update asset.') };
  }
}

export async function regenerateAssetQrAction(formData: FormData): Promise<void> {
  const ctx = await requireAdminContextOrThrow();
  const assetId = String(formData.get('assetId') ?? '');
  const branchId = String(formData.get('branchId') ?? '');
  await container.asset.regenerateAssetQrToken(ctx, assetId);
  revalidatePath('/admin/assets');
  if (branchId) {
    revalidatePath(`/admin/branches/${branchId}/qr-print`);
  }
}

export async function deleteAssetAction(formData: FormData): Promise<void> {
  const ctx = await requireAdminContextOrThrow();
  const assetId = String(formData.get('assetId') ?? '');
  const branchId = String(formData.get('branchId') ?? '');
  await container.asset.deleteAsset(ctx, assetId);
  revalidatePath('/admin/assets');
  if (branchId) {
    revalidatePath(`/admin/branches/${branchId}/qr-print`);
  }
}

export interface InviteActionState extends ActionState {
  inviteUrl?: string;
  branchName?: string;
  expiresAtIso?: string;
}

export async function createMaidInviteAction(
  _prevState: InviteActionState,
  formData: FormData
): Promise<InviteActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const branchId = String(formData.get('branchId') ?? '').trim();
    const displayName = String(formData.get('displayName') ?? '').trim();
    const phone = String(formData.get('phone') ?? '').trim();

    const result = await container.org.createMaidInvite(ctx, {
      branchId,
      ...(displayName ? { displayName } : {}),
      ...(phone ? { phone } : {}),
    });

    if (result.isErr()) {
      return { error: result.error.message };
    }

    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(
      /\/+$/,
      ''
    );
    const inviteUrl = `${baseUrl}/maid/join?token=${encodeURIComponent(result.value.inviteToken)}`;

    return {
      success: `Invite link generated for ${result.value.branchName}.`,
      inviteUrl,
      branchName: result.value.branchName,
      expiresAtIso: result.value.expiresAt.toISOString(),
    };
  } catch (error) {
    return { error: formatError(error, 'Failed to generate invite link.') };
  }
}

export async function toggleMemberBranchAction(input: {
  userId: string;
  branchId: string;
  assigned: boolean;
}): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const result = input.assigned
      ? await container.org.unassignUserFromBranch(ctx, input.branchId, input.userId)
      : await container.org.assignUserToBranch(ctx, {
          userId: input.userId,
          branchId: input.branchId,
        });

    if (result.isErr()) {
      return { error: result.error.message };
    }

    revalidatePath('/admin/team');
    revalidatePath('/maid');
    return { success: 'Updated branch assignment.' };
  } catch (error) {
    return { error: formatError(error, 'Failed to update branch assignment.') };
  }
}

export async function createChecklistTemplateAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const rawBranchId = String(formData.get('branchId') ?? '').trim();
    const result = await container.ops.createChecklistTemplate(ctx, {
      branchId: rawBranchId || null,
      title: String(formData.get('title') ?? ''),
      requiresPhoto: formData.get('requiresPhoto') === 'on',
      sortOrder: Number(formData.get('sortOrder') ?? 0),
    });

    if (result.isErr()) {
      return { error: result.error.message };
    }

    revalidatePath('/admin/checklists');
    return { success: `Checklist item "${result.value.title}" added.` };
  } catch (error) {
    return { error: formatError(error, 'Failed to create checklist template.') };
  }
}

export async function toggleChecklistTemplateAction(formData: FormData): Promise<void> {
  const ctx = await requireAdminContextOrThrow();
  const templateId = String(formData.get('templateId') ?? '');
  const nextActive = formData.get('nextActive') === 'true';
  await container.ops.updateChecklistTemplate(ctx, templateId, { isActive: nextActive });
  revalidatePath('/admin/checklists');
}

export async function deleteChecklistTemplateAction(formData: FormData): Promise<void> {
  const ctx = await requireAdminContextOrThrow();
  const templateId = String(formData.get('templateId') ?? '');
  await container.ops.deleteChecklistTemplate(ctx, templateId);
  revalidatePath('/admin/checklists');
}

import type { TicketStatus } from '@laundro/mod-asset';

export async function updateTicketStatusAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const ticketId = String(formData.get('ticketId') ?? '').trim();
    const status = String(formData.get('status') ?? 'open') as TicketStatus;

    const result = await container.asset.updateTicketStatus(ctx, ticketId, { status });
    if (result.isErr()) {
      return { error: result.error.message };
    }

    revalidatePath('/admin/tickets');
    return { success: `Ticket status updated to ${status.replace('_', ' ')}.` };
  } catch (error) {
    return { error: formatError(error, 'Failed to update ticket status.') };
  }
}

import { parseThbToSatang } from '@/lib/money';

export async function resolveTicketAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const ticketId = String(formData.get('ticketId') ?? '').trim();
    const rawThb = String(formData.get('repairCostThb') ?? '0').trim();
    const repairCostSatang = parseThbToSatang(rawThb, { allowZero: true });
    if (repairCostSatang === null) {
      return { error: 'Repair cost must be a valid non-negative amount.' };
    }

    const result = await container.asset.resolveTicket(ctx, ticketId, {
      repairCostSatang,
    });
    if (result.isErr()) {
      return { error: result.error.message };
    }

    revalidatePath('/admin/tickets');
    return { success: 'Ticket resolved and repair cost recorded.' };
  } catch (error) {
    return { error: formatError(error, 'Failed to resolve ticket.') };
  }
}

import type { DocumentType } from '@laundro/mod-docs';
import type {
  FinanceCategory,
  PaymentMethod,
  TransactionType,
} from '@laundro/mod-finance';

export async function createTransactionAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const rawThb = String(formData.get('amountThb') ?? '').trim();
    const amountSatang = parseThbToSatang(rawThb);
    if (amountSatang === null) {
      return { error: 'Amount must be a positive number in THB.' };
    }
    const occurredAtRaw = String(formData.get('occurredAt') ?? '').trim();

    const result = await container.finance.createTransaction(ctx, {
      branchId: String(formData.get('branchId') ?? '').trim(),
      type: String(formData.get('type') ?? 'income') as TransactionType,
      category: String(formData.get('category') ?? 'coin_collection') as FinanceCategory,
      amountSatang,
      paymentMethod: String(formData.get('paymentMethod') ?? 'cash') as PaymentMethod,
      relatedTicketId: String(formData.get('relatedTicketId') ?? '').trim() || null,
      receiptPhotoKey: String(formData.get('receiptPhotoKey') ?? '').trim() || null,
      note: String(formData.get('note') ?? '').trim() || null,
      ...(occurredAtRaw ? { occurredAt: new Date(occurredAtRaw) } : {}),
    });

    if (result.isErr()) {
      return { error: result.error.message };
    }

    revalidatePath('/admin/finance');
    revalidatePath('/admin');
    return { success: 'Transaction recorded.' };
  } catch (error) {
    return { error: formatError(error, 'Failed to record transaction.') };
  }
}

export async function createDocumentAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const result = await container.docs.createDocument(ctx, {
      branchId: String(formData.get('branchId') ?? '').trim(),
      assetId: String(formData.get('assetId') ?? '').trim() || null,
      docType: String(formData.get('docType') ?? 'other') as DocumentType,
      title: String(formData.get('title') ?? '').trim(),
      fileKey: String(formData.get('fileKey') ?? '').trim(),
      expiresAt: String(formData.get('expiresAt') ?? '').trim() || null,
    });

    if (result.isErr()) {
      return { error: result.error.message };
    }

    revalidatePath('/admin/documents');
    revalidatePath('/admin');
    return { success: `Document "${result.value.title}" uploaded.` };
  } catch (error) {
    return { error: formatError(error, 'Failed to save document.') };
  }
}

export async function deleteDocumentAction(formData: FormData): Promise<void> {
  const ctx = await requireAdminContextOrThrow();
  const documentId = String(formData.get('documentId') ?? '').trim();
  await container.docs.deleteDocument(ctx, documentId);
  revalidatePath('/admin/documents');
  revalidatePath('/admin');
}
