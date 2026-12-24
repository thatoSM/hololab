import { useEffect, useState } from 'react'
import { fetchGpGroup, type GpRecord } from '../data/celestrak'
import { searchScenes, type Scene } from './catalogue'
import { HISTORY_DAYS, type SatPasses } from './overflights'
import type { HistoryIn } from './worker'

/** Element-set groups searched. Starlink (thousands of satellites) is left out; `resource` holds Sentinel-2 and Landsat. */
export const HISTORY_GROUPS = ['stations', 'weather', 'resource', 'sa']

export interface Place {
  lat: number
  lon: number
}

export interface History {
  fromMs: number
  toMs: number
  /** null while still working. */
  sats: SatPasses[] | null
  satError: string | null
  searched: number
  scenes: Scene[] | null
  sceneError: string | null
}

export function useHistory(place: Place | null): History | null {
  const [state, setState] = useState<(History & { place: Place }) | null>(null)
  useEffect(() => {
    if (!place) return
    const ctrl = new AbortController()
    const toMs = Date.now()
    const fromMs = toMs - HISTORY_DAYS * 86400_000
    let worker: Worker | null = null
    let live = true
    setState({ place, fromMs, toMs, sats: null, satError: null, searched: 0, scenes: null, sceneError: null })
    const patch = (p: Partial<History>) => live && setState((s) => (s ? { ...s, ...p } : s))

    searchScenes(place.lat, place.lon, fromMs, toMs, ctrl.signal).then(
      (scenes) => patch({ scenes }),
      (e: Error) => patch({ scenes: [], sceneError: e.message }),
    )

    Promise.allSettled(HISTORY_GROUPS.map((g) => fetchGpGroup(g, ctrl.signal))).then((results) => {
      if (!live) return
      const records: GpRecord[] = results.flatMap((r) => (r.status === 'fulfilled' ? r.value.records : []))
      const failed = HISTORY_GROUPS.filter((_, i) => results[i].status === 'rejected')
      const satError = failed.length ? `No element sets for: ${failed.join(', ')}. The list is incomplete.` : null
      if (!records.length) return patch({ sats: [], satError })
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (e: MessageEvent<SatPasses[]>) => patch({ sats: e.data, satError, searched: new Set(records.map((r) => r.norad)).size })
      worker.onerror = () => patch({ sats: [], satError: 'Orbit calculation failed.' })
      worker.postMessage({ records, lat: place.lat, lon: place.lon, fromMs, toMs } satisfies HistoryIn)
    })

    return () => {
      live = false
      ctrl.abort()
      worker?.terminate()
    }
  }, [place])
  // Never show the previous place's results under a new place.
  return state && state.place === place ? state : null
}
