import type { ReactNode } from 'react'
import { formatAge, formatKm, type Freshness, ageMs } from '../freshness'
import type { Status } from '../hooks'
import { SGP4_VERIFIED } from '../sat/sgp4ver/result'

export interface LayerRow {
  id: string
  label: string
  color: string
  on: boolean
  status: Status
  /** Time the data was produced/fetched at. */
  updatedAt: number | null
  count: number
  note?: string
  error?: string | null
  stale: boolean
}

export function LayerPanel({ rows, onToggle, now, lowData, onLowData, children }: { rows: LayerRow[]; onToggle: (id: string) => void; now: number; lowData: boolean; onLowData: () => void; children?: ReactNode }) {
  return (
    <aside className="hud ew-left">
      <h3>LAYERS</h3>
      <label className="layer on lowdata">
        <input type="checkbox" checked={lowData} onChange={onLowData} />
        <span className="lname">Low-data mode</span>
        <span className="lmeta">Slower polling, no Starlink, lower resolution</span>
      </label>
      {rows.map((r) => (
        <label key={r.id} className={`layer ${r.on ? 'on' : ''}`}>
          <input type="checkbox" checked={r.on} onChange={() => onToggle(r.id)} />
          <span className="dot" style={{ background: r.stale && r.on ? '#5a6670' : r.color }} />
          <span className="lname">{r.label}</span>
          <span className="lmeta">
            {!r.on
              ? 'off'
              : r.status === 'loading'
                ? 'loading…'
                : r.status === 'error' && r.updatedAt == null
                  ? 'no data'
                  : `${r.count} · ${formatAge(ageMs(r.updatedAt, now))}${r.stale ? ' · STALE' : ''}`}
          </span>
          {r.on && r.error && <span className="lerr">{r.error}</span>}
          {r.on && r.note && <span className="lnote">{r.note}</span>}
        </label>
      ))}
      {children}
    </aside>
  )
}

export interface Hud {
  kind: string
  title: string
  rows: [string, string][]
  fresh: Freshness
  extra?: ReactNode
}

export function ObjectHud({ info, now, onClose }: { info: Hud | null; now: number; onClose: () => void }) {
  if (!info) {
    return (
      <aside className="hud ew-right">
        <h3>OBJECT</h3>
        <p className="hint">Click a satellite, aircraft or quake. Drag to rotate, scroll to zoom, Esc to clear.</p>
      </aside>
    )
  }
  const age = ageMs(info.fresh.dataTime, now)
  return (
    <aside className="hud ew-right">
      <h3>
        {info.title}
        <button className="x" onClick={onClose} aria-label="Close">×</button>
      </h3>
      <div className="kind">{info.kind}</div>
      <dl>
        {info.rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className={`acc ${info.fresh.stale ? 'stale' : ''}`}>
        <div>
          DATA AGE <b>{formatAge(age)}</b>
          {info.fresh.stale && <b className="warn"> · STALE</b>}
        </div>
        <div>
          EST. ERROR <b>± {formatKm(info.fresh.estErrorKm)}</b>
        </div>
        <div className="hint">{info.fresh.errorBasis}</div>
        <div className="hint">Source: {info.fresh.source}</div>
      </div>
      {info.extra}
    </aside>
  )
}

export interface Chip {
  label: string
  state: 'ok' | 'stale' | 'error' | 'off' | 'loading'
  detail: string
}

export function HealthBar({ chips }: { chips: Chip[] }) {
  return (
    <header className="ew-top">
      <span className="brand">EARTH WATCH</span>
      {chips.map((c) => (
        <span key={c.label} className={`chip ${c.state}`} title={c.detail}>
          <i /> {c.label} <small>{c.detail}</small>
        </span>
      ))}
    </header>
  )
}

export const MAX_OFFSET_MIN = 24 * 60

export function TimeBar({ simNow, offsetMin, onOffset }: { simNow: number; offsetMin: number; onOffset: (min: number) => void }) {
  const d = new Date(simNow)
  const sast = new Intl.DateTimeFormat('en-ZA', { timeZone: 'Africa/Johannesburg', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d)
  const live = offsetMin === 0
  const label = live ? 'LIVE' : `${offsetMin > 0 ? '+' : '−'}${Math.floor(Math.abs(offsetMin) / 60)}h ${String(Math.abs(offsetMin) % 60).padStart(2, '0')}m`
  return (
    <footer className="hud ew-bottom">
      <button className={`btn live ${live ? 'on' : ''}`} onClick={() => onOffset(0)} title="Back to live">● {label}</button>
      <input
        className="slider"
        type="range"
        min={-MAX_OFFSET_MIN}
        max={MAX_OFFSET_MIN}
        step={1}
        value={offsetMin}
        onChange={(e) => onOffset(Number(e.target.value))}
        aria-label="Time offset, minus 24 hours to plus 24 hours"
      />
      <span>UTC {d.toISOString().slice(11, 19)}</span>
      <span>SAST {sast}</span>
      {!live && <span className="warn">Flights hidden (live-only)</span>}
    </footer>
  )
}

export interface CheckResult {
  at: number
  errKm: number
  tleAgeH: number
}

export function AccuracyCheck({ onRun, result, busy, message }: { onRun: () => void; result: CheckResult | null; busy: boolean; message: string | null }) {
  return (
    <div className="acccheck">
      <h3>ACCURACY CHECK</h3>
      <button className="btn" disabled={busy} onClick={onRun}>{busy ? 'CHECKING…' : 'COMPARE ISS TO LIVE'}</button>
      {message && <div className="hint">{message}</div>}
      {result && (
        <div className="hint">
          Predicted vs live ISS: <b>{result.errKm.toFixed(3)} km</b> (element age {result.tleAgeH.toFixed(1)} h). Live position from api.wheretheiss.at.
        </div>
      )}
      <div className="hint">
        Orbit maths vs the <a href="https://celestrak.org/publications/AIAA/2006-6753/" target="_blank" rel="noreferrer">published SGP4 test values</a>: worst error <b>{SGP4_VERIFIED.worstPositionMm} mm</b> (satellite {SGP4_VERIFIED.worstNorad}; {SGP4_VERIFIED.states} positions, {SGP4_VERIFIED.satellites} satellites). This tests the maths only, not how good a day-old element set is.
      </div>
    </div>
  )
}

import type { ConjEvent, ConjFile } from '../conjunction/data'

const tf = new Intl.DateTimeFormat('en-ZA', { timeZone: 'Africa/Johannesburg', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })

export function ConjunctionPanel({ file, selected, onSelect, now }: { file: ConjFile | null; selected: number | null; onSelect: (i: number) => void; now: number }) {
  if (!file) return null
  const gen = Date.parse(file.generatedAt)
  const stale = now - gen > 12 * 3600_000
  return (
    <div className="acccheck">
      <h3>CLOSE APPROACHES &lt; {file.thresholdKm} KM</h3>
      <div className="hint">
        Screened {file.primaries} stations/SA objects against {file.secondaries} catalogue objects, {file.hours} h from {formatAge(ageMs(file.fromMs, now))}. {stale && <b className="warn">STALE · </b>}
        SGP4 mean-element screening: miss distances are uncertain by km, so these are candidates, not collision probabilities.
      </div>
      {file.events.length === 0 && <div className="hint">None found in this window.</div>}
      <ul className="conj">
        {file.events.slice(0, 12).map((e: ConjEvent, i) => (
          <li key={i}>
            <button className={selected === i ? 'active' : ''} onClick={() => onSelect(i)} disabled={e.tcaMs < now - 3600_000}>
              {e.a.name} × {e.b.name}
              <small>
                {formatKm(e.missKm)} · {tf.format(e.tcaMs)} SAST · {e.relSpeedKms} km/s
              </small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

import type { PassIndex } from '../rf/data'

export function PassImagePanel({ index, now }: { index: PassIndex | null; now: number }) {
  if (!index) return null
  return (
    <div className="acccheck">
      <h3>WEATHER IMAGES (OWN RECEIVER)</h3>
      {index.images.length === 0 && <div className="hint">No images published yet.</div>}
      {index.images.slice(0, 5).map((im) => (
        <div key={im.file} className="hint">
          {im.name} · {tf.format(im.aosMs)} SAST · {formatAge(ageMs(im.losMs, now))}
        </div>
      ))}
      <div className="hint">Draped along the ground track without map projection: edges are approximate. Newest five shown; older than 24 h are faded.</div>
    </div>
  )
}
