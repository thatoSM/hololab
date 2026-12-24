/// <reference lib="webworker" />
import { findOverflights } from './overflights'
import type { GpRecord } from '../data/celestrak'

export interface HistoryIn {
  records: GpRecord[]
  lat: number
  lon: number
  fromMs: number
  toMs: number
}

self.onmessage = (e: MessageEvent<HistoryIn>) => {
  const m = e.data
  ;(self as unknown as Worker).postMessage(findOverflights(m.records, m.lat, m.lon, m.fromMs, m.toMs))
}
