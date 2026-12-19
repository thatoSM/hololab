import { useState, useSyncExternalStore } from 'react'
import { PERF, type PerfStore } from './perf'

/** Small always-on readout, bottom right. */
export function FpsCounter({ store, perf, auto }: { store: PerfStore; perf: boolean; auto: boolean }) {
  const s = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const cls = s.fps === 0 ? '' : s.fps >= 50 ? 'good' : s.fps >= 30 ? 'warn' : 'bad'
  return (
    <div className={`hud fps ${cls}`} role="status" aria-label="Frame rate">
      <b>{s.fps ? Math.round(s.fps) : '--'}</b> FPS
      <span>{perf ? (auto ? `PERF (auto) · cap ${PERF.fpsCap}` : `PERF · cap ${PERF.fpsCap}`) : 'full quality'}</span>
    </div>
  )
}

interface PanelProps {
  store: PerfStore
  perf: boolean
  auto: boolean
  onToggle: () => void
  starlinkOn: boolean
  starlinkTotal: number
}

/** Layer-panel section: performance mode switch and the 30 s frame test. */
export function PerfPanel({ store, perf, auto, onToggle, starlinkOn, starlinkTotal }: PanelProps) {
  const s = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const [copied, setCopied] = useState(false)
  return (
    <div className="perfpanel">
      <label className={`layer ${perf ? 'on' : ''} lowdata`}>
        <input type="checkbox" checked={perf} onChange={onToggle} />
        <span className="lname">Performance mode{perf && auto ? ' (switched on automatically)' : ''}</span>
        <span className="lmeta">
          Starlink capped at {PERF.starlinkCap}, smaller points, {PERF.fpsCap} fps cap, 1x resolution. Turns on by itself if fps stays under {PERF.autoBelowFps}.
        </span>
      </label>
      <div className="lmeta" style={{ margin: '4px 0' }}>
        {s.recording != null ? (
          <>
            Frame test running… {Math.round(s.recording)}/30 s. Leave this tab visible and do not touch the globe.{' '}
            <button className="btn" onClick={() => store.cancel()}>CANCEL</button>
          </>
        ) : (
          <button className="btn" onClick={() => store.start()} title="Records 30 s of frame times and gives average, 1% low and stutters">
            RUN 30 s FRAME TEST
          </button>
        )}
        {!starlinkOn && s.recording == null && <div>For the Starlink test, switch the Starlink layer on first ({starlinkTotal || 'about 9000'} satellites).</div>}
      </div>
      {s.report && (
        <>
          <pre className="perfreport">{s.report}</pre>
          <button
            className="btn"
            onClick={() => {
              void navigator.clipboard?.writeText(s.report ?? '').then(() => setCopied(true))
            }}
          >
            {copied ? 'COPIED' : 'COPY RESULT'}
          </button>
        </>
      )}
    </div>
  )
}
