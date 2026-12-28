'use client';

import { Loader2, LogOut } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useI18n } from '@/lib/i18n/client';

export function SignOutButton({
  signOutAction,
}: {
  signOutAction: () => Promise<void>;
}) {
  const { t } = useI18n();
  const [isPending, setIsPending] = useState(false);

  const handleConfirm = async () => {
    setIsPending(true);
    try {
      await signOutAction();
    } finally {
      setIsPending(false);
    }
  };

  return (
    <ConfirmDialog
      title={t.common.signOutConfirmTitle}
      description={t.common.signOutConfirmDesc}
      confirmLabel={t.common.signOut}
      cancelLabel={t.common.cancel}
      destructive
      pending={isPending}
      onConfirm={handleConfirm}
      trigger={
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isPending}
          aria-busy={isPending}
          className="min-w-11 px-2.5 sm:px-3.5"
        >
          {isPending ? (
            <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />
          ) : (
            <LogOut className="size-4" strokeWidth={2} aria-hidden />
          )}
          <span className="sr-only sm:not-sr-only">
            {isPending ? t.common.signingOut : t.common.signOut}
          </span>
        </Button>
      }
    />
  );
}
