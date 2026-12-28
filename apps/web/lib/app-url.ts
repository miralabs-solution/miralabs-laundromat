import { headers } from 'next/headers';

export interface AppBaseUrlInputs {
  envUrl?: string | null;
  forwardedHost?: string | null;
  host?: string | null;
  forwardedProto?: string | null;
}

function firstHeaderValue(value: string | null | undefined): string {
  if (!value) return '';
  return value.split(',')[0]?.trim() ?? '';
}

function isLocalHost(host: string): boolean {
  const lower = host.toLowerCase();
  return (
    lower.startsWith('localhost') ||
    lower.startsWith('127.0.0.1') ||
    lower.startsWith('[::1]')
  );
}

/**
 * Resolves the canonical public base URL for QR links and staff invite URLs.
 * Prefers NEXT_PUBLIC_APP_URL when configured, otherwise derives from incoming
 * request headers (so Vercel preview and custom domains never fall back to localhost).
 */
export function resolveAppBaseUrl(input: AppBaseUrlInputs): string {
  const explicit = input.envUrl?.trim();
  if (explicit) {
    return explicit.replace(/\/+$/, '');
  }

  const resolvedHost =
    firstHeaderValue(input.forwardedHost) || firstHeaderValue(input.host);
  if (resolvedHost) {
    const rawProto = firstHeaderValue(input.forwardedProto).toLowerCase();
    const proto =
      rawProto === 'http' || rawProto === 'https'
        ? rawProto
        : isLocalHost(resolvedHost)
          ? 'http'
          : 'https';
    return `${proto}://${resolvedHost}`.replace(/\/+$/, '');
  }

  return 'http://localhost:3000';
}

export async function getAppBaseUrl(): Promise<string> {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (envUrl?.trim()) {
    return resolveAppBaseUrl({ envUrl });
  }

  try {
    const h = await headers();
    return resolveAppBaseUrl({
      envUrl,
      forwardedHost: h.get('x-forwarded-host'),
      host: h.get('host'),
      forwardedProto: h.get('x-forwarded-proto'),
    });
  } catch {
    return resolveAppBaseUrl({ envUrl });
  }
}
