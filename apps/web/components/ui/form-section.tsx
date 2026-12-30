import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * A titled group of fields inside a form dialog: an icon, an uppercase
 * heading, and optionally a control pinned to the right of the heading row.
 */
export function FormSection({
  icon: Icon,
  title,
  action,
  className,
  children,
}: {
  icon: LucideIcon;
  title: string;
  /** Rendered right-aligned on the heading row. */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn('space-y-4', className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className="flex items-center gap-2 text-caption font-semibold tracking-wide text-primary-strong uppercase">
          <Icon className="size-4" strokeWidth={2} aria-hidden />
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}
