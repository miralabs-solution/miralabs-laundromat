import Link from 'next/link';
import type { ReactNode } from 'react';
import { resolveAuthenticatedUser } from '@/lib/session';
import { signOutAction } from './admin/actions';
import { AdminShell } from './admin-shell';

export default async function AdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const authUser = await resolveAuthenticatedUser().catch(() => null);

  if (authUser) {
    return (
      <AdminShell
        user={{
          displayName: authUser.displayName,
          email: authUser.email,
          role: authUser.tenant?.role,
        }}
        signOutAction={signOutAction}
      >
        {children}
      </AdminShell>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#2D3136]">
      <header className="border-b border-[#E6E5E0] bg-white/95 backdrop-blur-xs print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            href="/admin"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[#2D3136]"
          >
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#3B6E6C]" />
            Laundromat Ops
          </Link>
          <Link
            href="/admin/login"
            className="rounded-lg bg-[#3B6E6C] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#315C5A]"
          >
            Sign In
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 print:max-w-none print:p-0">
        {children}
      </main>
    </div>
  );
}
