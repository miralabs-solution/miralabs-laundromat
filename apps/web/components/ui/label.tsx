'use client';

import * as LabelPrimitive from '@radix-ui/react-label';
import type { ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/cn';

/**
 * Form field label. Always pass `htmlFor` so clicking the text focuses the
 * control and screen readers announce the pair.
 */
export function Label({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      className={cn(
        'mb-1.5 block text-supporting font-semibold text-foreground',
        className
      )}
      {...props}
    />
  );
}
