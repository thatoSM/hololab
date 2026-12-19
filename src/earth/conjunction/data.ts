import { cacheInfo, type CacheInfo } from '../../pwa/offline'
import { expandGpFile, GP_BASE, type GpRecord } from '../data/celestrak'

export const CONJ_URL = GP_BASE.replace(/\/gp$/, '/conjunctions.json')

export interface ConjObject {
  name: string
  norad: number
  row: (string | number)[]
}
export interface ConjEvent {
  a: ConjObject
  b: ConjObject
  tcaMs: number
  missKm: number
  relSpeedKms: number
}
export interface ConjFile {
  generatedAt: string
  fromMs: number
  hours: number
  thresholdKm: number
  primaries: number
  secondaries: number
  fields: string[]
  method: string
  events: ConjEvent[]
}

export async function fetchConjunctions(signal?: AbortSignal, onCache?: (c: CacheInfo) => void): Promise<ConjFile> {
  const res = await fetch(CONJ_URL, { signal })
  if (!res.ok) throw new Error(`Conjunction file: HTTP ${res.status}${res.status === 404 ? ' (cache job has not run yet)' : ''}`)
  onCache?.(cacheInfo(res))
  const j = (await res.json()) as ConjFile
  if (!Array.isArray(j.events)) throw new Error('Unexpected conjunction file')
  return j
}

export function objectRecord(o: ConjObject, fields: string[]): GpRecord | null {
  return expandGpFile({ group: 'conj', fetchedAt: '', source: '', fields, rows: [o.row] })[0] ?? null
}
