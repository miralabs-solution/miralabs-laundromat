'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { isAppError } from '@laundro/kernel';
import type { AssetCategory, AssetStatus, TicketStatus } from '@laundro/mod-asset';
import type { DocumentType } from '@laundro/mod-docs';
import type {
  FinanceCategory,
  PaymentMethod,
  TransactionType,
} from '@laundro/mod-finance';
import { container } from '@/lib/container';
import { parseThbToSatang } from '@/lib/money';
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

export interface ShiftDetailsView {
  attendance: {
    id: string;
    branchId: string;
    branchName: string;
    staffName: string;
    checkInAtIso: string;
    checkOutAtIso: string | null;
    checkInLat: string;
    checkInLng: string;
    distanceMeters: number;
    checkInPhotoUrl: string | null;
    checkOutPhotoUrl: string | null;
  };
  report: {
    id: string;
    waterMeter: string | null;
    electricMeter: string | null;
    gasLevel: string | null;
    detergentLevel: string | null;
    notes: string | null;
    submittedAtIso: string;
  } | null;
  items: Array<{
    id: string;
    templateId: string;
    templateTitle: string;
    isChecked: boolean;
    photoUrl: string | null;
    note: string | null;
  }>;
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
  revalidatePath('/admin');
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

export async function regenerateBranchQrAction(branchId: string): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const result = await container.org.regenerateBranchQrToken(ctx, branchId);
    if (result.isErr()) {
      return { error: result.error.message };
    }
    revalidatePath('/admin/branches');
    revalidatePath(`/admin/branches/${branchId}/qr-print`);
    return { success: 'Branch check-in QR regenerated.' };
  } catch (error) {
    return { error: formatError(error, 'Failed to regenerate branch QR token.') };
  }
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

export async function regenerateAssetQrAction(input: {
  assetId: string;
  branchId: string;
}): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const result = await container.asset.regenerateAssetQrToken(ctx, input.assetId);
    if (result.isErr()) {
      return { error: result.error.message };
    }
    revalidatePath('/admin/assets');
    if (input.branchId) {
      revalidatePath(`/admin/branches/${input.branchId}/qr-print`);
    }
    return { success: 'Machine QR token regenerated.' };
  } catch (error) {
    return { error: formatError(error, 'Failed to regenerate machine QR token.') };
  }
}

export async function deleteAssetAction(input: {
  assetId: string;
  branchId: string;
}): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const result = await container.asset.deleteAsset(ctx, input.assetId);
    if (result.isErr()) {
      return { error: result.error.message };
    }
    revalidatePath('/admin/assets');
    if (input.branchId) {
      revalidatePath(`/admin/branches/${input.branchId}/qr-print`);
    }
    return { success: 'Asset deleted.' };
  } catch (error) {
    return { error: formatError(error, 'Failed to delete asset.') };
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

export async function setStaffActiveStatusAction(input: {
  userId: string;
  isActive: boolean;
}): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const result = await container.org.setStaffActiveStatus(ctx, input);
    if (result.isErr()) {
      return { error: result.error.message };
    }
    revalidatePath('/admin/team');
    return {
      success: input.isActive
        ? 'Staff account reactivated.'
        : 'Staff account deactivated.',
    };
  } catch (error) {
    return { error: formatError(error, 'Failed to update staff account status.') };
  }
}

export async function resetStaffPinAction(input: {
  userId: string;
  pin: string;
}): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const result = await container.org.resetStaffPin(ctx, input);
    if (result.isErr()) {
      return { error: result.error.message };
    }
    revalidatePath('/admin/team');
    return { success: 'Staff PIN has been reset.' };
  } catch (error) {
    return { error: formatError(error, 'Failed to reset staff PIN.') };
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

export async function toggleChecklistTemplateAction(input: {
  templateId: string;
  nextActive: boolean;
}): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const result = await container.ops.updateChecklistTemplate(ctx, input.templateId, {
      isActive: input.nextActive,
    });
    if (result.isErr()) {
      return { error: result.error.message };
    }
    revalidatePath('/admin/checklists');
    return {
      success: input.nextActive
        ? 'Checklist item enabled.'
        : 'Checklist item disabled.',
    };
  } catch (error) {
    return { error: formatError(error, 'Failed to update checklist template.') };
  }
}

export async function deleteChecklistTemplateAction(
  templateId: string
): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const result = await container.ops.deleteChecklistTemplate(ctx, templateId);
    if (result.isErr()) {
      return { error: result.error.message };
    }
    revalidatePath('/admin/checklists');
    return { success: 'Checklist item deleted.' };
  } catch (error) {
    return { error: formatError(error, 'Failed to delete checklist template.') };
  }
}

export async function getShiftDetailsAction(
  attendanceLogId: string
): Promise<{ error?: string; details?: ShiftDetailsView }> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const result = await container.ops.getShiftDetails(ctx, attendanceLogId);
    if (result.isErr()) {
      return { error: result.error.message };
    }

    const { attendance, report, items } = result.value;
    const storage = container.scopedStorage(ctx.orgId);

    const [checkInPhotoUrl, checkOutPhotoUrl, itemViews] = await Promise.all([
      attendance.checkInPhotoKey
        ? storage
            .getSignedUrl('shop-media', attendance.checkInPhotoKey, 3600)
            .catch(() => null)
        : Promise.resolve(null),
      attendance.checkOutPhotoKey
        ? storage
            .getSignedUrl('shop-media', attendance.checkOutPhotoKey, 3600)
            .catch(() => null)
        : Promise.resolve(null),
      Promise.all(
        items.map(async (item) => ({
          id: item.id,
          templateId: item.templateId,
          templateTitle: item.templateTitle,
          isChecked: item.isChecked,
          note: item.note,
          photoUrl: item.photoKey
            ? await storage.getSignedUrl('shop-media', item.photoKey, 3600).catch(() => null)
            : null,
        }))
      ),
    ]);

    return {
      details: {
        attendance: {
          id: attendance.id,
          branchId: attendance.branchId,
          branchName: attendance.branchName,
          staffName: attendance.staffName,
          checkInAtIso: attendance.checkInAt.toISOString(),
          checkOutAtIso: attendance.checkOutAt ? attendance.checkOutAt.toISOString() : null,
          checkInLat: attendance.checkInLat,
          checkInLng: attendance.checkInLng,
          distanceMeters: attendance.distanceMeters,
          checkInPhotoUrl,
          checkOutPhotoUrl,
        },
        report: report
          ? {
              id: report.id,
              waterMeter: report.waterMeter,
              electricMeter: report.electricMeter,
              gasLevel: report.gasLevel,
              detergentLevel: report.detergentLevel,
              notes: report.notes,
              submittedAtIso: report.submittedAt.toISOString(),
            }
          : null,
        items: itemViews,
      },
    };
  } catch (error) {
    return { error: formatError(error, 'Failed to load shift details.') };
  }
}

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

export async function deleteDocumentAction(documentId: string): Promise<ActionState> {
  try {
    const ctx = await requireAdminContextOrThrow();
    const result = await container.docs.deleteDocument(ctx, documentId.trim());
    if (result.isErr()) {
      return { error: result.error.message };
    }
    revalidatePath('/admin/documents');
    revalidatePath('/admin');
    return { success: 'Document deleted.' };
  } catch (error) {
    return { error: formatError(error, 'Failed to delete document.') };
  }
}
