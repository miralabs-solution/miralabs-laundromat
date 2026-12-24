'use client';

export function PrintSheetButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-lg bg-[#3B6E6C] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#315C5A]"
    >
      Print Sticker Sheet
    </button>
  );
}
