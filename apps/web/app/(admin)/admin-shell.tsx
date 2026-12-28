'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  Building2,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  Menu,
  Users,
  Wallet,
  WashingMachine,
  Wrench,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { SignOutButton } from '@/components/sign-out-button';
import { Button } from '@/components/ui/button';
import type { Dictionary } from '@/lib/i18n';
import { LanguageSwitcher, useI18n } from '@/lib/i18n/client';

export interface AdminShellUser {
  displayName?: string;
  email?: string;
  role?: string;
}

interface NavItem {
  href: string;
  labelKey: keyof Omit<Dictionary['nav'], 'groups'>;
  Icon: ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean }>;
  exact?: boolean;
  roles?: ReadonlyArray<string>;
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
        Icon: LayoutDashboard,
      },
    ],
  },
  {
    groupKey: 'operations',
    items: [
      {
        href: '/admin/branches',
        labelKey: 'branches',
        Icon: Building2,
        roles: ['owner', 'manager'],
      },
      { href: '/admin/assets', labelKey: 'assets', Icon: WashingMachine },
      {
        href: '/admin/checklists',
        labelKey: 'checklists',
        Icon: ClipboardCheck,
        roles: ['owner', 'manager'],
      },
      { href: '/admin/tickets', labelKey: 'tickets', Icon: Wrench },
    ],
  },
  {
    groupKey: 'management',
    items: [
      {
        href: '/admin/team',
        labelKey: 'team',
        Icon: Users,
        roles: ['owner', 'manager'],
      },
      {
        href: '/admin/finance',
        labelKey: 'finance',
        Icon: Wallet,
        roles: ['owner', 'manager'],
      },
      { href: '/admin/documents', labelKey: 'documents', Icon: FileText },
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

function getLocalizedRole(role: string | undefined, t: Dictionary): string {
  switch (role) {
    case 'owner':
      return t.common.owner;
    case 'manager':
      return t.common.manager;
    case 'technician':
      return t.common.technician;
    case 'maid':
      return t.common.maid;
    default:
      return t.common.owner;
  }
}

export function AdminShell({
  user,
  hasTenant = true,
  signOutAction,
  children,
}: {
  user: AdminShellUser;
  hasTenant?: boolean;
  signOutAction: () => Promise<void>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { t } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Always close mobile drawer on route navigation
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const visibleNavGroups = useMemo(() => {
    const role = user.role;
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.roles || !role || item.roles.includes(role)
      ),
    })).filter((group) => group.items.length > 0);
  }, [user.role]);

  const displayLabel = user.displayName || user.email || t.common.owner;
  const secondaryLabel =
    user.displayName && user.email
      ? user.email
      : getLocalizedRole(user.role, t);
  const initial = displayLabel.trim().charAt(0).toUpperCase() || 'O';
  const currentTitle = hasTenant
    ? getCurrentPageLabel(pathname, t)
    : t.branches.orgSetupTitle;

  // Onboarding shell before an organization exists: hide sidebar nav to prevent navigating to org-required pages
  if (!hasTenant) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-border bg-paper px-4 sm:px-6 print:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <WashingMachine className="size-5" strokeWidth={2} aria-hidden />
            </span>
            <span className="truncate text-body font-semibold text-foreground" translate="no">
              MiraLabs Laundry
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <LanguageSwitcher compact />
            <SignOutButton signOutAction={signOutAction} />
          </div>
        </header>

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

  const sidebarContent = (
    <div className="flex h-full max-h-dvh flex-col overflow-hidden bg-paper">
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
        <Link
          href="/admin"
          onClick={() => setMobileOpen(false)}
          className="flex min-w-0 items-center gap-2.5"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <WashingMachine className="size-5" strokeWidth={2} aria-hidden />
          </span>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-supporting font-semibold text-foreground" translate="no">
              MiraLabs Laundry
            </div>
            <div className="truncate text-caption text-muted-foreground">
              {t.common.ownerConsole}
            </div>
          </div>
        </Link>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden"
          aria-label={t.common.closeMenu}
        >
          <X className="size-5" strokeWidth={2} aria-hidden />
        </Button>
      </div>

      <nav
        className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-3"
        aria-label={t.common.ownerConsole}
      >
        {visibleNavGroups.map((group) => (
          <div key={group.groupKey}>
            <div className="mb-1 px-3 text-caption font-semibold text-muted-foreground">
              {t.nav.groups[group.groupKey]}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isItemActive(pathname, item);
                const Icon = item.Icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-[44px] items-center gap-3 rounded-md px-3 text-supporting transition-colors duration-150 ${
                        active
                          ? 'bg-ice font-semibold text-primary-strong'
                          : 'font-normal text-foreground hover:bg-muted'
                      }`}
                    >
                      <Icon
                        className={`size-5 shrink-0 ${
                          active ? 'text-primary-strong' : 'text-muted-foreground'
                        }`}
                        strokeWidth={2}
                        aria-hidden
                      />
                      <span>{t.nav[item.labelKey]}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 space-y-3 border-t border-border p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2.5 rounded-md bg-background px-2.5 py-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ice text-supporting font-semibold text-primary-strong">
            {initial}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-supporting font-semibold text-foreground">
              {displayLabel}
            </div>
            <div className="truncate text-caption text-muted-foreground">
              {secondaryLabel}
            </div>
          </div>
        </div>

        <p className="px-1 text-caption text-muted-foreground">
          Powered by{' '}
          <span className="font-semibold text-foreground" translate="no">
            MiraLabs Solution
          </span>
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-background text-foreground lg:flex">
      {/* Desktop fixed sidebar */}
      <aside className="hidden h-dvh max-h-dvh w-60 shrink-0 overflow-hidden border-r border-border bg-paper lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:block print:hidden">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer powered by Radix Dialog (focus trap, Escape, scroll lock) */}
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-foreground/35 backdrop-blur-[1px] lg:hidden print:hidden" />
          <DialogPrimitive.Content
            id="admin-mobile-nav"
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-40 h-dvh max-h-dvh w-64 max-w-[85vw] overflow-hidden border-r border-border bg-paper shadow-(--shadow-floating) focus:outline-none lg:hidden print:hidden"
          >
            <DialogPrimitive.Title className="sr-only">
              {t.common.ownerConsole}
            </DialogPrimitive.Title>
            {sidebarContent}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Right column: shared top bar (desktop + mobile) + page content */}
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col lg:pl-60 print:pl-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-border bg-paper px-3 sm:px-6 print:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden"
              aria-label={t.common.openMenu}
              aria-expanded={mobileOpen}
              aria-controls="admin-mobile-nav"
            >
              <Menu className="size-5" strokeWidth={2} aria-hidden />
            </Button>
            <span className="truncate text-section text-foreground">{currentTitle}</span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <LanguageSwitcher compact />
            <SignOutButton signOutAction={signOutAction} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8 print:max-w-none print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
