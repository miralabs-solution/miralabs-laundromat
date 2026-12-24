'use client';

import { useI18n } from '@/lib/i18n/client';

export function PrintSheetButton() {
  const { t } = useI18n();

  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-lg bg-[#3B6E6C] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#315C5A]"
    >
      {t.branches.printNow}
    </button>
  );
}
