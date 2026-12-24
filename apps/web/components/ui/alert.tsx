import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { StatusTone } from '@/lib/status';

const ALERT_STYLES: Record<Exclude<StatusTone, 'neutral'>, string> = {
  error: 'bg-error-soft text-error',
  warning: 'bg-warning-soft text-warning',
  success: 'bg-success-soft text-success',
  info: 'bg-info-soft text-info',
};

export function Alert({
  tone,
  title,
  children,
  className,
}: {
  tone: Exclude<StatusTone, 'neutral'>;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const Icon =
    tone === 'error'
      ? AlertCircle
      : tone === 'warning'
        ? AlertTriangle
        : tone === 'success'
          ? CheckCircle2
          : Info;

  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={cn(
        'flex items-start gap-2.5 rounded-md px-3.5 py-3 text-supporting',
        ALERT_STYLES[tone],
        className
      )}
    >
      <Icon className="mt-0.5 size-5 shrink-0" strokeWidth={2} aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
