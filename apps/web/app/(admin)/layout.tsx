import type { ReactNode } from 'react';
import { resolveAuthenticatedUser } from '@/lib/session';
import { signOutAction } from './admin/actions';
import { AdminPublicHeader } from './admin-public-header';
import { AdminShell } from './admin-shell';

export default async function AdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const authUser = await resolveAuthenticatedUser().catch(() => null);

  if (authUser && authUser.tenant?.role !== 'maid') {
    return (
      <AdminShell
        user={{
          displayName: authUser.displayName,
          email: authUser.email,
          role: authUser.tenant?.role,
        }}
        hasTenant={Boolean(authUser.tenant)}
        signOutAction={signOutAction}
      >
        {children}
      </AdminShell>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <AdminPublicHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8 print:max-w-none print:p-0">
        {children}
      </main>

      <footer className="py-4 text-center text-caption text-muted-foreground print:hidden">
        Powered by{' '}
        <span className="font-semibold text-foreground" translate="no">
          MiraLabs Solution
        </span>
      </footer>
    </div>
  );
}
