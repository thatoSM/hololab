import { cacheInfo, type CacheInfo } from '../../pwa/offline'
import { GP_BASE } from '../data/celestrak'
import type { TrackPoint } from './ribbon'

export const PASSES_BASE = GP_BASE.replace(/\/data\/gp$/, '/passes')

export interface PassImage {
  file: string
  name: string
  norad: number
  aosMs: number
  losMs: number
  swathKm: number
  track: TrackPoint[]
  flipU: boolean
  flipV: boolean
  georef: string
}
export interface PassIndex {
  updatedAt: string
  images: PassImage[]
}

export async function fetchPassImages(signal?: AbortSignal, onCache?: (c: CacheInfo) => void): Promise<PassIndex> {
  const res = await fetch(`${PASSES_BASE}/index.json`, { signal })
  if (!res.ok) throw new Error(`Ground-station images: HTTP ${res.status}${res.status === 404 ? ' (no pass published yet)' : ''}`)
  onCache?.(cacheInfo(res))
  const j = (await res.json()) as PassIndex
  if (!Array.isArray(j.images)) throw new Error('Unexpected passes index')
  return j
}
