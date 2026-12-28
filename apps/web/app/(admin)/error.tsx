'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useI18n } from '@/lib/i18n/client';

export default function AdminErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';

  useEffect(() => {
    console.error('[admin] route error:', error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg py-10">
      <Card className="space-y-4 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-error-soft text-error">
          <AlertTriangle className="size-6" strokeWidth={2} aria-hidden />
        </div>
        <div>
          <h1 className="text-section text-foreground">
            {isTh ? 'ไม่สามารถโหลดหน้านี้ได้ชั่วคราว' : 'Unable to load this page'}
          </h1>
          <p className="mt-1 text-supporting text-muted-foreground">
            {isTh
              ? 'เกิดข้อผิดพลาดในการเชื่อมต่อระบบหรือฐานข้อมูล กรุณาลองโหลดใหม่อีกครั้ง'
              : 'A connection or server error occurred while loading this page. Please try again.'}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <Button type="button" onClick={reset}>
            <RotateCcw className="size-4" strokeWidth={2} aria-hidden />
            {isTh ? 'ลองใหม่อีกครั้ง' : 'Try Again'}
          </Button>
          <Link
            href="/admin"
            className={buttonClasses({ variant: 'outline', size: 'default' })}
          >
            {t.nav.dashboard}
          </Link>
        </div>
      </Card>
    </div>
  );
}
