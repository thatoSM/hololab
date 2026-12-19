import { STALE_AFTER } from '../freshness'
import { cacheInfo, type CacheInfo } from '../../pwa/offline'

/**
 * Satellite groups. The browser never talks to CelesTrak directly: a scheduled GitHub Action
 * (scripts/fetch-celestrak.mjs) fetches each group at most every 3 h and publishes compact JSON
 * on the `data` branch, which the app reads. This keeps us inside CelesTrak's usage rules
 * (GP data only changes about every 2 h; repeated fetches get blocked).
 */
export interface SatGroupDef {
  id: string
  label: string
  color: string
  /** CelesTrak query string used by the cache script. */
  query: string
}

export const SAT_GROUPS: SatGroupDef[] = [
  { id: 'stations', label: 'ISS & stations', color: '#ffd23f', query: 'GROUP=stations' },
  { id: 'starlink', label: 'Starlink', color: '#00e5ff', query: 'GROUP=starlink' },
  { id: 'weather', label: 'Weather', color: '#7dff7d', query: 'GROUP=weather' },
  // CelesTrak has no "South Africa" group, so the cache script asks by name. Names are unverified guesses, see README.
  { id: 'sa', label: 'South African', color: '#ff7ad9', query: 'NAME=ZACUBE|SUMBANDILA|MDASAT|NSIGHT|TSHEPISO|SUNSAT' },
]

export const GP_FIELDS = ['name', 'norad', 'epoch', 'mm', 'ecc', 'inc', 'raan', 'argp', 'ma', 'bstar', 'mmdot', 'mmddot', 'setno', 'rev'] as const

export interface GpFile {
  group: string
  fetchedAt: string
  source: string
  fields: readonly string[]
  rows: (string | number)[][]
}

export interface GpRecord {
  name: string
  norad: number
  epochMs: number
  omm: Record<string, string | number>
}

/** Columns in the compact file to CelesTrak's OMM JSON keys. */
const OMM_KEYS: Record<string, string> = {
  name: 'OBJECT_NAME',
  norad: 'NORAD_CAT_ID',
  epoch: 'EPOCH',
  mm: 'MEAN_MOTION',
  ecc: 'ECCENTRICITY',
  inc: 'INCLINATION',
  raan: 'RA_OF_ASC_NODE',
  argp: 'ARG_OF_PERICENTER',
  ma: 'MEAN_ANOMALY',
  bstar: 'BSTAR',
  mmdot: 'MEAN_MOTION_DOT',
  mmddot: 'MEAN_MOTION_DDOT',
  setno: 'ELEMENT_SET_NO',
  rev: 'REV_AT_EPOCH',
}

export function ommToRow(o: Record<string, unknown>): (string | number)[] {
  return GP_FIELDS.map((f) => {
    const v = o[OMM_KEYS[f]]
    return typeof v === 'number' || typeof v === 'string' ? v : 0
  })
}

export function parseEpoch(epoch: string): number {
  return Date.parse(/Z|[+-]\d\d:?\d\d$/.test(epoch) ? epoch : `${epoch}Z`)
}

export function expandGpFile(file: GpFile): GpRecord[] {
  if (!file || !Array.isArray(file.rows) || !Array.isArray(file.fields)) throw new Error('Unexpected GP file')
  const idx = new Map(file.fields.map((f, i) => [f, i]))
  const out: GpRecord[] = []
  for (const row of file.rows) {
    const omm: Record<string, string | number> = { OBJECT_ID: '', EPHEMERIS_TYPE: 0, CLASSIFICATION_TYPE: 'U' }
    for (const [f, key] of Object.entries(OMM_KEYS)) {
      const i = idx.get(f)
      if (i !== undefined) omm[key] = row[i]
    }
    const epochMs = parseEpoch(String(omm.EPOCH))
    if (!Number.isFinite(epochMs)) continue
    out.push({ name: String(omm.OBJECT_NAME), norad: Number(omm.NORAD_CAT_ID), epochMs, omm })
  }
  return out
}

/** Base URL of the cached GP files. Override with VITE_GP_BASE (e.g. your own mirror). */
export const GP_BASE: string =
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_GP_BASE ?? 'https://raw.githubusercontent.com/thatoSM/hololab/data/gp'

export async function fetchGpGroup(id: string, signal?: AbortSignal): Promise<{ records: GpRecord[]; fetchedAt: number; cache: CacheInfo }> {
  const res = await fetch(`${GP_BASE}/${id}.json`, { signal })
  if (!res.ok) throw new Error(`GP cache ${id}: HTTP ${res.status}${res.status === 404 ? ' (cache job has not run yet)' : ''}`)
  const file = (await res.json()) as GpFile
  return { records: expandGpFile(file), fetchedAt: Date.parse(file.fetchedAt), cache: cacheInfo(res) }
}

export const gpStale = (fetchedAt: number | null, now: number) => fetchedAt == null || now - fetchedAt > STALE_AFTER.gp
