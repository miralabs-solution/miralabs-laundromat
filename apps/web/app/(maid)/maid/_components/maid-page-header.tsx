'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { buttonClasses } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/client';

export function MaidPageHeader({
  backHref,
  backLabel,
  eyebrow,
  title,
  rightSlot,
}: {
  backHref: string;
  backLabel?: string;
  eyebrow?: string;
  title?: string;
  rightSlot?: ReactNode;
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={backHref}
          className={buttonClasses({ variant: 'outline', size: 'sm' })}
        >
          <ArrowLeft className="size-4" strokeWidth={2} aria-hidden />
          {backLabel ?? t.common.back}
        </Link>
        {rightSlot}
      </div>

      {(eyebrow || title) && (
        <div>
          {eyebrow && (
            <p className="text-caption font-semibold text-primary-strong">
              {eyebrow}
            </p>
          )}
          {title && (
            <h1 className="mt-0.5 text-title text-foreground">{title}</h1>
          )}
        </div>
      )}
    </div>
  );
}
