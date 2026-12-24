'use client';

import { useEffect, useState } from 'react';

export function LineBrowserBanner() {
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
    <div className="border-b border-[#E9D9B8] bg-[#FBF6EA] px-4 py-2.5 text-xs text-[#6F5322]">
      <div className="mx-auto flex max-w-md items-start justify-between gap-3">
        <p className="leading-relaxed">
          For camera &amp; GPS check-in, tap the menu and choose{' '}
          <strong className="font-semibold">Open in Chrome / Safari</strong>, then{' '}
          <strong className="font-semibold">Add to Home Screen</strong>.
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss browser notice"
          className="shrink-0 rounded px-1.5 py-0.5 text-[#8C6126] hover:bg-[#F2E5C7]"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
