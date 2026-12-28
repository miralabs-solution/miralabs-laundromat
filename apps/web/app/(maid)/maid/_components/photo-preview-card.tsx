'use client';

import { RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/client';

function formatFileSizeKb(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function PhotoPreviewCard({
  previewUrl,
  alt,
  sizeBytes,
  disabled = false,
  onRetake,
  onRemove,
  compact = false,
}: {
  previewUrl: string;
  alt: string;
  sizeBytes?: number | null;
  disabled?: boolean;
  onRetake?: () => void;
  onRemove: () => void;
  compact?: boolean;
}) {
  const { locale } = useI18n();
  const isTh = locale === 'th';

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-muted">
      <div className="flex items-center justify-center bg-muted p-2">
        <img
          src={previewUrl}
          alt={alt}
          className={
            compact
              ? 'max-h-40 w-full rounded-md object-cover'
              : 'max-h-64 w-full rounded-md object-contain'
          }
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-paper px-3 py-2">
        <span className="text-caption text-muted-foreground tabular-nums">
          {sizeBytes ? `${formatFileSizeKb(sizeBytes)} / 200 KB` : 'WebP'}
        </span>
        <div className="flex items-center gap-2">
          {onRetake && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={onRetake}
            >
              <RefreshCw className="size-4" strokeWidth={2} aria-hidden />
              {isTh ? 'ถ่ายใหม่' : 'Retake'}
            </Button>
          )}
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={disabled}
            onClick={onRemove}
            aria-label={isTh ? `ลบรูป (${alt})` : `Remove photo (${alt})`}
          >
            <Trash2 className="size-4" strokeWidth={2} aria-hidden />
            {isTh ? 'ลบรูป' : 'Remove'}
          </Button>
        </div>
      </div>
    </div>
  );
}
