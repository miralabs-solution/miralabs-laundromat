'use client';

import { AlertTriangle, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n/client';

export function LineBrowserBanner() {
  const { t } = useI18n();
  const [isLineBrowser, setIsLineBrowser] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && /\bLine\//i.test(navigator.userAgent)) {
      setIsLineBrowser(true);
    }
  }, []);

  if (!isLineBrowser || dismissed) {
    return null;
  }

  return (
    <div className="border-b border-border bg-warning-soft px-4 py-2.5 text-caption text-warning">
      <div className="mx-auto flex max-w-3xl items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden />
          <p className="leading-relaxed">
            <strong className="font-semibold">{t.maid.lineBannerTitle}: </strong>
            {t.maid.lineBannerDesc}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss browser notice"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-warning hover:bg-warning/10"
        >
          <X className="size-4" strokeWidth={2} aria-hidden />
        </button>
      </div>
    </div>
  );
}
