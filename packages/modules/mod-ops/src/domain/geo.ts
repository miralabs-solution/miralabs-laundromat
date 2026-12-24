import { ValidationError } from '@laundro/kernel';

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Computes great-circle distance in whole meters between two WGS84 coordinates
 * using the Haversine formula.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const radLat1 = toRadians(lat1);
  const radLat2 = toRadians(lat2);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(radLat1) * Math.cos(radLat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

/**
 * Builds the canonical object storage key hierarchy:
 * `{orgId}/{branchId}/{module}/{yyyy-mm}/{uuid}.webp`
 */
export function buildMediaStorageKey(params: {
  orgId: string;
  branchId: string;
  module: string;
  date?: Date;
  uuid?: string;
}): string {
  const orgId = params.orgId.trim();
  const branchId = params.branchId.trim();
  const mod = params.module.trim().replace(/[^a-z0-9_-]/gi, '');
  if (!orgId || !branchId || !mod) {
    throw new ValidationError('orgId, branchId, and module are required for media storage keys.');
  }

  const now = params.date ?? new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const id = params.uuid ?? globalThis.crypto.randomUUID();

  return `${orgId}/${branchId}/${mod}/${year}-${month}/${id}.webp`;
}
