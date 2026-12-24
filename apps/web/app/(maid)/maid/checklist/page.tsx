import Link from 'next/link';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { requireMaidSessionOrRedirect } from '@/lib/session';
import { ShiftChecklistClient } from './checklist-client';

export default async function MaidChecklistPage() {
  const [{ tenant }, { locale, t }] = await Promise.all([
    requireMaidSessionOrRedirect(),
    getServerI18n(),
  ]);
  const shiftResult = await container.ops.getActiveShift(tenant);

  if (shiftResult.isErr() || !shiftResult.value) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <h1 className="text-section text-foreground">
          {locale === 'th' ? 'ยังไม่ได้ลงเวลาเข้างาน' : 'No Active Shift'}
        </h1>
        <p className="mt-2 text-supporting text-muted-foreground">
          {locale === 'th'
            ? 'กรุณาลงเวลาเข้างานที่สาขาก่อนส่งรายงานเช็กลิสต์ประจำกะ'
            : 'Please check in at your branch before filling out the shift checklist.'}
        </p>
        <Link
          href="/maid"
          className={buttonClasses({ variant: 'default', size: 'lg', className: 'mt-5' })}
        >
          {t.common.back}
        </Link>
      </Card>
    );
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
