import Link from 'next/link';
import type { ReactNode } from 'react';
import { resolveAuthenticatedUser } from '@/lib/session';
import { signOutAction } from './admin/actions';

export default async function AdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const authUser = await resolveAuthenticatedUser().catch(() => null);

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#2D3136]">
      <header className="border-b border-[#E6E5E0] bg-white/95 backdrop-blur-xs print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/admin"
              className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[#2D3136]"
            >
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#3B6E6C]" />
              Laundromat Ops
            </Link>
            {authUser && (
              <nav className="flex flex-wrap items-center gap-1">
                <Link
                  href="/admin"
                  className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#646B73] transition hover:bg-[#F2F2EE] hover:text-[#2D3136]"
                >
                  Dashboard
                </Link>
                <Link
                  href="/admin/branches"
                  className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#646B73] transition hover:bg-[#F2F2EE] hover:text-[#2D3136]"
                >
                  Branches
                </Link>
                <Link
                  href="/admin/assets"
                  className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#646B73] transition hover:bg-[#F2F2EE] hover:text-[#2D3136]"
                >
                  Assets
                </Link>
                <Link
                  href="/admin/team"
                  className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#646B73] transition hover:bg-[#F2F2EE] hover:text-[#2D3136]"
                >
                  Team
                </Link>
                <Link
                  href="/admin/checklists"
                  className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#646B73] transition hover:bg-[#F2F2EE] hover:text-[#2D3136]"
                >
                  Checklists
                </Link>
                <Link
                  href="/admin/tickets"
                  className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#646B73] transition hover:bg-[#F2F2EE] hover:text-[#2D3136]"
                >
                  Tickets
                </Link>
                <Link
                  href="/admin/finance"
                  className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#646B73] transition hover:bg-[#F2F2EE] hover:text-[#2D3136]"
                >
                  Finance
                </Link>
                <Link
                  href="/admin/documents"
                  className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#646B73] transition hover:bg-[#F2F2EE] hover:text-[#2D3136]"
                >
                  Documents
                </Link>
              </nav>
            )}
          </div>

          <div className="flex items-center gap-3">
            {authUser ? (
              <>
                <span className="hidden text-xs text-[#646B73] sm:inline">
                  {authUser.email ?? authUser.displayName ?? 'Owner'}
                </span>
                <form action={signOutAction}>
                  <button
                    type="submit"
                    className="rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-3 py-1.5 text-xs font-medium text-[#2D3136] transition hover:bg-[#EFEFEA]"
                  >
                    Sign Out
                  </button>
                </form>
              </>
            ) : (
              <Link
                href="/admin/login"
                className="rounded-lg bg-[#3B6E6C] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#315C5A]"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 print:max-w-none print:p-0">
        {children}
      </main>
    </div>
  );
}
