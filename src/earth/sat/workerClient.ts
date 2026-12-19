import type { GpRecord } from '../data/celestrak'
import type { WorkerIn, WorkerOut } from './worker'

/** Main-thread handle to the propagation worker. Keeps at most one tick in flight and recycles the buffer. */
export class SatWorkerClient {
  private worker: Worker
  private inFlight = false
  private spare: Float32Array | null = null
  /** Latest positions received (scene units, 3 per satellite), or null before the first reply. */
  latest: Float32Array | null = null
  latestT = 0
  lastMs = 0
  ready = false

  constructor(records: readonly GpRecord[]) {
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    this.worker.onmessage = (e: MessageEvent<WorkerOut>) => {
      const m = e.data
      if (m.type === 'ready') {
        this.ready = true
        return
      }
      this.spare = this.latest
      this.latest = m.positions
      this.latestT = m.t
      this.lastMs = m.ms
      this.inFlight = false
    }
    this.worker.postMessage({ type: 'init', records } satisfies WorkerIn)
  }

  /** Ask for positions at time t unless a request is already running. */
  request(t: number) {
    if (this.inFlight) return
    this.inFlight = true
    const msg: WorkerIn = { type: 'tick', t, buffer: this.spare ?? undefined }
    this.worker.postMessage(msg, this.spare ? [this.spare.buffer] : [])
    this.spare = null
  }

  dispose() {
    this.worker.terminate()
  }
}
