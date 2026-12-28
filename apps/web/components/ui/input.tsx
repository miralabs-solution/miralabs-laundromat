import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export const fieldBaseClasses =
  'w-full rounded-md border border-input bg-paper px-3.5 text-body text-foreground placeholder:text-muted-foreground transition-colors duration-150 focus:border-primary focus:outline-none disabled:opacity-60';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(fieldBaseClasses, 'h-12', className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(fieldBaseClasses, 'h-12', className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(fieldBaseClasses, 'min-h-[88px] py-2.5', className)}
      {...props}
    />
  );
}
