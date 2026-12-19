/// <reference lib="webworker" />
import { buildSat, type Sat } from './propagate'
import { computeScenePositions } from './bulk'
import type { GpRecord } from '../data/celestrak'

export type WorkerIn = { type: 'init'; records: readonly GpRecord[] } | { type: 'tick'; t: number; buffer?: Float32Array }
export type WorkerOut = { type: 'ready'; built: number } | { type: 'pos'; t: number; positions: Float32Array; ms: number }

let sats: (Sat | null)[] = []

self.onmessage = (e: MessageEvent<WorkerIn>) => {
  const m = e.data
  if (m.type === 'init') {
    sats = m.records.map(buildSat)
    ;(self as unknown as Worker).postMessage({ type: 'ready', built: sats.filter(Boolean).length } satisfies WorkerOut)
  } else {
    const t0 = performance.now()
    const positions = m.buffer && m.buffer.length === sats.length * 3 ? m.buffer : new Float32Array(sats.length * 3)
    computeScenePositions(sats, m.t, positions)
    ;(self as unknown as Worker).postMessage({ type: 'pos', t: m.t, positions, ms: performance.now() - t0 } satisfies WorkerOut, [positions.buffer])
  }
}
