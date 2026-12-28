export function sanitizeMaidNextPath(next: string | null | undefined): string {
  if (!next) return '/maid';
  const trimmed = next.trim();
  if (!trimmed || !trimmed.startsWith('/maid') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/maid';
  }

  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.origin !== 'http://localhost') {
      return '/maid';
    }
    if (parsed.pathname !== '/maid' && !parsed.pathname.startsWith('/maid/')) {
      return '/maid';
    }
    // Never bounce back to auth/onboarding routes as a post-login target
    if (
      parsed.pathname === '/maid/login' ||
      parsed.pathname.startsWith('/maid/login/') ||
      parsed.pathname === '/maid/join' ||
      parsed.pathname.startsWith('/maid/join/')
    ) {
      return '/maid';
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return '/maid';
  }
}

export function buildMaidLoginRedirectUrl(nextPath?: string | null): string {
  const sanitized = sanitizeMaidNextPath(nextPath);
  if (sanitized === '/maid') {
    return '/maid/login';
  }
  return `/maid/login?next=${encodeURIComponent(sanitized)}`;
}

export function buildCheckInRequiredRedirectUrl(nextPath?: string | null): string {
  const sanitized = sanitizeMaidNextPath(nextPath);
  const params = new URLSearchParams({ notice: 'checkin_required' });
  if (sanitized !== '/maid') {
    params.set('next', sanitized);
  }
  return `/maid?${params.toString()}`;
}
