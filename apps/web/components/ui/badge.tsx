import {
  AlertCircle,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Circle,
  ClipboardList,
  Clock,
  Inbox,
  PackageCheck,
  Wrench,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import type { StatusDescriptor, StatusTone } from '@/lib/status';

const TONE_CLASSES: Record<StatusTone, string> = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  error: 'bg-error-soft text-error',
  info: 'bg-info-soft text-info',
  neutral: 'bg-neutral-soft text-neutral',
};

function renderStatusIcon(icon: StatusDescriptor['icon']) {
  const iconProps = { className: 'size-3.5 shrink-0', strokeWidth: 2, 'aria-hidden': true as const };
  switch (icon) {
    case 'check':
      return <CheckCircle2 {...iconProps} />;
    case 'clock':
      return <Clock {...iconProps} />;
    case 'alert':
      return <AlertTriangle {...iconProps} />;
    case 'error':
      return <AlertCircle {...iconProps} />;
    case 'wrench':
      return <Wrench {...iconProps} />;
    case 'archive':
      return <Archive {...iconProps} />;
    case 'inbox':
      return <Inbox {...iconProps} />;
    case 'clipboard':
      return <ClipboardList {...iconProps} />;
    case 'package':
      return <PackageCheck {...iconProps} />;
    case 'circle':
    default:
      return <Circle {...iconProps} />;
  }
}

export function StatusBadge({
  status,
  className,
}: {
  status: StatusDescriptor;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-caption font-semibold',
        TONE_CLASSES[status.tone],
        className
      )}
    >
      {renderStatusIcon(status.icon)}
      <span>{status.label}</span>
    </span>
  );
}
