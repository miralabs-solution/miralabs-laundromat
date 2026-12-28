export function sanitizeAdminNextPath(next: string | null | undefined): string {
  if (!next) return '/admin';
  const trimmed = next.trim();
  if (
    !trimmed ||
    !trimmed.startsWith('/admin') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\')
  ) {
    return '/admin';
  }

  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.origin !== 'http://localhost') {
      return '/admin';
    }
    if (parsed.pathname !== '/admin' && !parsed.pathname.startsWith('/admin/')) {
      return '/admin';
    }
    // Never bounce back to the login route
    if (
      parsed.pathname === '/admin/login' ||
      parsed.pathname.startsWith('/admin/login/')
    ) {
      return '/admin';
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return '/admin';
  }
}

export function buildAdminLoginRedirectUrl(nextPath?: string | null): string {
  const sanitized = sanitizeAdminNextPath(nextPath);
  if (sanitized === '/admin') {
    return '/admin/login';
  }
  return `/admin/login?next=${encodeURIComponent(sanitized)}`;
}
