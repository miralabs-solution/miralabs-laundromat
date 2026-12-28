import { redirect } from 'next/navigation';
import { container } from '@/lib/container';
import { buildCheckInRequiredRedirectUrl } from '@/lib/maid-redirect';
import { requireMaidSessionOrRedirect } from '@/lib/session';
import { ShiftChecklistClient } from './checklist-client';

export default async function MaidChecklistPage() {
  const { tenant } = await requireMaidSessionOrRedirect('/maid/checklist');
  const shiftResult = await container.ops.getActiveShift(tenant);

  if (shiftResult.isErr() || !shiftResult.value) {
    redirect(buildCheckInRequiredRedirectUrl('/maid/checklist'));
  }

  const { attendance, branchName, templates } = shiftResult.value;

  return (
    <ShiftChecklistClient
      attendanceLogId={attendance.id}
      branchId={attendance.branchId}
      branchName={branchName}
      checkInAtIso={attendance.checkInAt.toISOString()}
      templates={templates.map((tpl) => ({
        id: tpl.id,
        title: tpl.title,
        requiresPhoto: tpl.requiresPhoto,
      }))}
    />
  );
}
