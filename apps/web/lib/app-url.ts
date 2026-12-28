import { headers } from 'next/headers';

const FALLBACK_BASE_URL = 'http://localhost:3000';
const FORBIDDEN_HOST_CHARS_RE = /[/\\@?#\s]/;
const HOSTNAME_WITH_PORT_RE =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*(?::(\d{1,5}))?$/;
const IPV6_WITH_PORT_RE = /^\[[0-9a-fA-F:]+\](?::(\d{1,5}))?$/;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export interface AppBaseUrlInputs {
  envUrl?: string | null;
  forwardedHost?: string | null;
  host?: string | null;
  forwardedProto?: string | null;
}

function firstHeaderValue(value: string | null | undefined): string {
  if (!value) return '';
  if (hasControlChars(value)) {
    return value;
  }
  return value.split(',')[0]?.trim() ?? '';
}

function isLocalHost(host: string): boolean {
  const lower = host.toLowerCase();
  return (
    lower === 'localhost' ||
    lower.startsWith('localhost:') ||
    lower === '127.0.0.1' ||
    lower.startsWith('127.0.0.1:') ||
    lower === '[::1]' ||
    lower.startsWith('[::1]:')
  );
}

function isValidRfcHostWithOptionalPort(host: string): boolean {
  if (!host || hasControlChars(host) || FORBIDDEN_HOST_CHARS_RE.test(host)) {
    return false;
  }

  const match = HOSTNAME_WITH_PORT_RE.exec(host) ?? IPV6_WITH_PORT_RE.exec(host);
  if (!match) {
    return false;
  }

  const portStr = match[1];
  if (portStr !== undefined) {
    const port = Number(portStr);
    if (!Number.isInteger(port) || port < 1 || port > 65535 || String(port) !== portStr) {
      return false;
    }
  }

  return true;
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
  if (!resolvedHost) {
    return FALLBACK_BASE_URL;
  }

  if (!isValidRfcHostWithOptionalPort(resolvedHost)) {
    return FALLBACK_BASE_URL;
  }

  const rawProto = firstHeaderValue(input.forwardedProto).toLowerCase();
  let proto: 'http' | 'https';
  if (!rawProto) {
    proto = isLocalHost(resolvedHost) ? 'http' : 'https';
  } else if (rawProto === 'http' || rawProto === 'https') {
    proto = rawProto;
  } else {
    return FALLBACK_BASE_URL;
  }

  try {
    const parsed = new URL(`${proto}://${resolvedHost}`);
    if (
      parsed.protocol !== `${proto}:` ||
      parsed.host.toLowerCase() !== resolvedHost.toLowerCase() ||
      parsed.pathname !== '/' ||
      parsed.search !== '' ||
      parsed.hash !== '' ||
      parsed.username !== '' ||
      parsed.password !== ''
    ) {
      return FALLBACK_BASE_URL;
    }
    return `${proto}://${parsed.host}`;
  } catch {
    return FALLBACK_BASE_URL;
  }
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
