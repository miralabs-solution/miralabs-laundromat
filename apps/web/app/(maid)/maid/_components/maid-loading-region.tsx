'use client';

import type { ReactNode } from 'react';
import { useI18n } from '@/lib/i18n/client';

export function MaidLoadingRegion({
  children,
  className = 'mx-auto max-w-lg space-y-4',
}: {
  children: ReactNode;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <div className={className} role="status" aria-label={t.common.loading}>
      {children}
    </div>
  );
}
