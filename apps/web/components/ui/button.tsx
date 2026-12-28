import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive';
export type ButtonSize = 'default' | 'lg' | 'sm' | 'icon';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  default:
    'bg-primary text-primary-foreground hover:bg-primary-strong disabled:opacity-60',
  secondary:
    'bg-secondary text-secondary-foreground hover:bg-ice/80 disabled:opacity-60',
  outline:
    'border border-border bg-paper text-foreground hover:bg-muted disabled:opacity-60',
  ghost:
    'bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-60',
  destructive:
    'bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-60',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  default: 'min-h-12 px-4 py-2.5 text-base leading-6 font-semibold',
  lg: 'min-h-[52px] px-5 py-3 text-base leading-6 font-semibold',
  sm: 'min-h-11 px-3.5 py-2 text-sm leading-5 font-semibold',
  icon: 'size-11 shrink-0 p-0',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function buttonClasses({
  variant = 'default',
  size = 'default',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-md transition-colors duration-150 ease-out cursor-pointer disabled:cursor-not-allowed',
    SIZE_CLASSES[size],
    VARIANT_CLASSES[variant],
    className
  );
}

export function Button({
  variant = 'default',
  size = 'default',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, className })}
      {...props}
    />
  );
}
