'use client';

import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/client';

export function PrintSheetButton() {
  const { t } = useI18n();

  return (
    <Button size="sm" onClick={() => window.print()}>
      <Printer className="size-4" strokeWidth={2} aria-hidden />
      {t.branches.printNow}
    </Button>
  );
}
