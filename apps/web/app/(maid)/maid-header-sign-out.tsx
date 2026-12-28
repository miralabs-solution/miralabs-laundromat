'use client';

import { usePathname } from 'next/navigation';
import { SignOutButton } from '@/components/sign-out-button';

const AUTH_ROUTES = ['/maid/login', '/maid/join'];

export function MaidHeaderSignOut({
  signOutAction,
}: {
  signOutAction: () => Promise<void>;
}) {
  const pathname = usePathname();
  const isAuthRoute = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (isAuthRoute) {
    return null;
  }

  return <SignOutButton signOutAction={signOutAction} />;
}
