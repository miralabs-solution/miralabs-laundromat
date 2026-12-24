'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { LanguageSwitcher, useI18n } from '@/lib/i18n/client';
import type { Dictionary } from '@/lib/i18n';

export interface AdminShellUser {
  displayName?: string;
  email?: string;
  role?: string;
}

interface NavItem {
  href: string;
  labelKey: keyof Omit<Dictionary['nav'], 'groups'>;
  icon: ReactNode;
  exact?: boolean;
}

interface NavGroup {
  groupKey: keyof Dictionary['nav']['groups'];
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    groupKey: 'overview',
    items: [
      {
        href: '/admin',
        labelKey: 'dashboard',
        exact: true,
        icon: (
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="9" rx="1.5" />
            <rect x="14" y="3" width="7" height="5" rx="1.5" />
            <rect x="14" y="12" width="7" height="9" rx="1.5" />
            <rect x="3" y="16" width="7" height="5" rx="1.5" />
          </svg>
        ),
      },
    ],
  },
  {
    groupKey: 'operations',
    items: [
      {
        href: '/admin/branches',
        labelKey: 'branches',
        icon: (
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 21h18" />
            <path d="M5 21V7l7-4 7 4v14" />
            <path d="M9 21v-6h6v6" />
          </svg>
        ),
      },
      {
        href: '/admin/assets',
        labelKey: 'assets',
        icon: (
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="2" width="16" height="20" rx="2" />
            <circle cx="12" cy="13" r="4" />
            <path d="M8 6h.01M12 6h.01" />
          </svg>
        ),
      },
      {
        href: '/admin/checklists',
        labelKey: 'checklists',
        icon: (
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 6h11M9 12h11M9 18h11" />
            <path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />
          </svg>
        ),
      },
      {
        href: '/admin/tickets',
        labelKey: 'tickets',
        icon: (
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
          </svg>
        ),
      },
    ],
  },
  {
    groupKey: 'management',
    items: [
      {
        href: '/admin/team',
        labelKey: 'team',
        icon: (
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
      {
        href: '/admin/finance',
        labelKey: 'finance',
        icon: (
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <path d="M2 10h20" />
          </svg>
        ),
      },
      {
        href: '/admin/documents',
        labelKey: 'documents',
        icon: (
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <path d="M14 2v6h6" />
            <path d="M8 13h8M8 17h5" />
          </svg>
        ),
      },
    ],
  },
];

function isItemActive(pathname: string, item: NavItem): boolean {
  if (item.exact) {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function getCurrentPageLabel(pathname: string, t: Dictionary): string {
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (isItemActive(pathname, item)) {
        return t.nav[item.labelKey];
      }
    }
  }
  return t.common.ownerConsole;
}

export function AdminShell({
  user,
  signOutAction,
  children,
}: {
  user: AdminShellUser;
  signOutAction: () => Promise<void>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { t } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayLabel = user.displayName || user.email || t.common.owner;
  const secondaryLabel =
    user.displayName && user.email ? user.email : user.role ?? t.common.owner;
  const initial = displayLabel.trim().charAt(0).toUpperCase() || 'O';
  const currentTitle = getCurrentPageLabel(pathname, t);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-[#E6E5E0] px-5">
        <Link
          href="/admin"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#3B6E6C] text-xs font-semibold text-white shadow-xs">
            LO
          </span>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight text-[#2D3136]">
              {t.common.appName}
            </div>
            <div className="text-[11px] text-[#7A828A]">{t.common.ownerConsole}</div>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-[#646B73] transition hover:bg-[#F2F2EE] hover:text-[#2D3136] lg:hidden"
          aria-label={t.common.closeMenu}
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5" aria-label="Admin navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.groupKey}>
            <div className="mb-1.5 px-3 text-[11px] font-medium tracking-wider text-[#8C939B] uppercase">
              {t.nav.groups[group.groupKey]}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isItemActive(pathname, item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
                        active
                          ? 'bg-[#EEF4F3] font-semibold text-[#2B5755]'
                          : 'font-medium text-[#5A626A] hover:bg-[#F5F5F1] hover:text-[#2D3136]'
                      }`}
                    >
                      <span className={active ? 'text-[#3B6E6C]' : 'text-[#848C94]'}>
                        {item.icon}
                      </span>
                      <span>{t.nav[item.labelKey]}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-2.5 border-t border-[#E6E5E0] p-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-medium text-[#7A828A]">TH / EN</span>
          <LanguageSwitcher compact />
        </div>
        <div className="flex items-center gap-2.5 rounded-xl bg-[#F7F7F5] px-3 py-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E3EEEC] text-xs font-semibold text-[#2B5755]">
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-[#2D3136]">
              {displayLabel}
            </div>
            <div className="truncate text-[11px] text-[#7A828A]">{secondaryLabel}</div>
          </div>
        </div>
        <form action={signOutAction}>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E6E5E0] bg-white px-3 py-2 text-xs font-medium text-[#5A626A] transition hover:bg-[#F5F5F1] hover:text-[#2D3136]"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            {t.common.signOut}
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#2D3136] lg:flex">
      {/* Desktop fixed sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#E6E5E0] bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block print:hidden">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-[#1F2428]/30 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] border-r border-[#E6E5E0] bg-white shadow-lg">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Right column: mobile top bar + page content */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-64 print:pl-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#E6E5E0] bg-white/95 px-4 backdrop-blur-xs lg:hidden print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-[#5A626A] transition hover:bg-[#F2F2EE] hover:text-[#2D3136]"
              aria-label={t.common.openMenu}
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-[#3B6E6C]" />
              <span className="text-sm font-semibold text-[#2D3136]">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E3EEEC] text-xs font-semibold text-[#2B5755]">
              {initial}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8 print:max-w-none print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
