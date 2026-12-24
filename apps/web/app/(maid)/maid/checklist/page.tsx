import Link from 'next/link';
import { container } from '@/lib/container';
import { requireMaidSessionOrRedirect } from '@/lib/session';
import { ShiftChecklistClient } from './checklist-client';

export default async function MaidChecklistPage() {
  const { tenant } = await requireMaidSessionOrRedirect();
  const shiftResult = await container.ops.getActiveShift(tenant);

  if (shiftResult.isErr() || !shiftResult.value) {
    return (
      <div className="rounded-2xl border border-[#E6E5E0] bg-white p-6 text-center shadow-xs">
        <h1 className="text-lg font-semibold text-[#2D3136]">No Active Shift</h1>
        <p className="mt-2 text-sm text-[#646B73]">
          Please check in at your branch before filling out the shift checklist.
        </p>
        <Link
          href="/maid"
          className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#3B6E6C] px-6 text-sm font-medium text-white"
        >
          Back to Check-In
        </Link>
      </div>
    );
  }

  const { attendance, branchName, templates } = shiftResult.value;

  return (
    <ShiftChecklistClient
      attendanceLogId={attendance.id}
      branchId={attendance.branchId}
      branchName={branchName}
      templates={templates.map((t) => ({
        id: t.id,
        title: t.title,
        requiresPhoto: t.requiresPhoto,
      }))}
    />
  );
}
