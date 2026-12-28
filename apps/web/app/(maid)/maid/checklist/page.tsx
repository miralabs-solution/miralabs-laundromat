import { redirect } from 'next/navigation';
import { container } from '@/lib/container';
import { requireMaidSessionOrRedirect } from '@/lib/session';
import { ShiftChecklistClient } from './checklist-client';

export default async function MaidChecklistPage() {
  const { tenant } = await requireMaidSessionOrRedirect();
  const shiftResult = await container.ops.getActiveShift(tenant);

  if (shiftResult.isErr() || !shiftResult.value) {
    redirect('/maid');
  }

  const { attendance, branchName, templates } = shiftResult.value;

  return (
    <ShiftChecklistClient
      attendanceLogId={attendance.id}
      branchId={attendance.branchId}
      branchName={branchName}
      templates={templates.map((tpl) => ({
        id: tpl.id,
        title: tpl.title,
        requiresPhoto: tpl.requiresPhoto,
      }))}
    />
  );
}
