/** Every live object carries its data age and an estimated error (CLAUDE.md). */
export interface Freshness {
  /** Where the number came from. */
  source: string
  /** Time the underlying observation/element set was produced (ms epoch), or null if unknown. */
  dataTime: number | null
  /** Estimated position error in km. Derived from a documented model, not from a measurement. */
  estErrorKm: number
  /** Short note explaining the error estimate. */
  errorBasis: string
  stale: boolean
}

export function ageMs(dataTime: number | null, now: number): number | null {
  return dataTime == null ? null : Math.max(0, now - dataTime)
}

export function formatAge(ms: number | null): string {
  if (ms == null) return 'unknown'
  const s = Math.round(ms / 1000)
  if (s < 90) return `${s}s ago`
  const m = Math.round(s / 60)
  if (m < 90) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} h ago`
  return `${Math.round(h / 24)} d ago`
}

export function formatKm(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`
}

/** Staleness thresholds per source, in ms. */
export const STALE_AFTER = {
  quakes: 30 * 60_000, // USGS feed refreshes about every minute; 30 min means our fetch failed
  flights: 10 * 60_000,
  gp: 12 * 3600_000, // cache job runs every 3 h
  satEpoch: 5 * 86400_000, // element set older than 5 d: SGP4 error grows too large to trust
} as const
