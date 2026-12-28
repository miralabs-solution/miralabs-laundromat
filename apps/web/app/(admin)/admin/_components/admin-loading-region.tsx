'use client';

import type { ReactNode } from 'react';
import { useI18n } from '@/lib/i18n/client';

export function AdminLoadingRegion({
  children,
  className = 'space-y-6',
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
