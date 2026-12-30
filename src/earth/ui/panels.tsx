import { useState, type ReactNode } from 'react'
import { Problem } from '../../Problem'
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

/** Shown without unfolding "More layers". */
const MAIN_LAYERS = ['stations', 'flights', 'quakes']

export function LayerPanel({ rows, onToggle, now, lowData, onLowData, children }: { rows: LayerRow[]; onToggle: (id: string) => void; now: number; lowData: boolean; onLowData: () => void; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const row = (r: LayerRow) => (
    <div key={r.id}>
      <label className={`layer ${r.on ? 'on' : ''}`}>
        <input type="checkbox" checked={r.on} onChange={() => onToggle(r.id)} />
        <span className="dot" style={{ background: r.on ? (r.stale ? '#5a6670' : r.color) : undefined }} />
        <span className="lname">{r.label}</span>
        <span className="lmeta">
          {!r.on ? '' : r.status === 'loading' ? 'loading…' : r.updatedAt == null ? '' : <>{r.count} · {formatAge(ageMs(r.updatedAt, now))}{r.stale && <span className="warn"> · old</span>}</>}
        </span>
        {r.on && r.note && <span className="lnote">{r.note}</span>}
      </label>
      {r.on && r.error && <Problem what={r.label} detail={r.error} />}
    </div>
  )
  const more = rows.filter((r) => !MAIN_LAYERS.includes(r.id))
  const moreOn = more.filter((r) => r.on).length
  return (
    <>
      <button className="btn layers-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>{open ? 'Close' : 'Layers'}</button>
      <aside className={`hud ew-left ${open ? 'open' : ''}`}>
        <h3>Layers</h3>
        {rows.filter((r) => MAIN_LAYERS.includes(r.id)).map(row)}
        <details className="more">
          <summary>More layers{moreOn > 0 && ` (${moreOn} on)`}</summary>
          {more.map(row)}
          <label className="layer on lowdata">
            <input type="checkbox" checked={lowData} onChange={onLowData} />
            <span className="lname">Low-data mode</span>
            <span className="lmeta">Slower updates, no Starlink, small pictures</span>
          </label>
        </details>
        {children}
      </aside>
    </>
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
  if (!info) return null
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
          Data age <b>{formatAge(age)}</b>
          {info.fresh.stale && <b className="warn"> · old</b>}
        </div>
        <div>
          Estimated error <b>± {formatKm(info.fresh.estErrorKm)}</b>
        </div>
        <div className="hint">{info.fresh.errorBasis}</div>
        <div className="hint">Source: {info.fresh.source}</div>
      </div>
      {info.extra}
    </aside>
  )
}

export const MAX_OFFSET_MIN = 24 * 60

export function TimeBar({ simNow, offsetMin, onOffset, children }: { simNow: number; offsetMin: number; onOffset: (min: number) => void; children?: ReactNode }) {
  const d = new Date(simNow)
  const sast = new Intl.DateTimeFormat('en-ZA', { timeZone: 'Africa/Johannesburg', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d)
  const live = offsetMin === 0
  const label = live ? 'Live' : `${offsetMin > 0 ? '+' : '−'}${Math.floor(Math.abs(offsetMin) / 60)}h ${String(Math.abs(offsetMin) % 60).padStart(2, '0')}m`
  return (
    <footer className="hud ew-bottom">
      <button className={`btn live ${live ? 'on' : ''}`} onClick={() => onOffset(0)} title="Back to live"><i />{label}</button>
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
      <span className="clock" title={`${d.toISOString().slice(11, 19)} UTC`}>{sast} SAST</span>
      <div className="foot">
        {children}
        {!live && <span className="warn">Flights hidden (live only)</span>}
      </div>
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
    <details className="acccheck">
      <summary>Accuracy check</summary>
      <button className="btn" disabled={busy} onClick={onRun}>{busy ? 'Checking…' : 'Compare ISS to live'}</button>
      {message && (message.startsWith('Turn on') ? <div className="hint">{message}</div> : <Problem what="Accuracy check" detail={message} />)}
      {result && (
        <div className="hint">
          Predicted vs live ISS: <b>{result.errKm.toFixed(3)} km</b> (element age {result.tleAgeH.toFixed(1)} h). Live position from api.wheretheiss.at.
        </div>
      )}
      <div className="hint">
        Orbit maths vs the <a href="https://celestrak.org/publications/AIAA/2006-6753/" target="_blank" rel="noreferrer">published SGP4 test values</a>: worst error <b>{SGP4_VERIFIED.worstPositionMm} mm</b> (satellite {SGP4_VERIFIED.worstNorad}; {SGP4_VERIFIED.states} positions, {SGP4_VERIFIED.satellites} satellites). This tests the maths only, not how good a day-old element set is.
      </div>
    </details>
  )
}

import type { ConjEvent, ConjFile } from '../conjunction/data'

const tf = new Intl.DateTimeFormat('en-ZA', { timeZone: 'Africa/Johannesburg', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })

export function ConjunctionPanel({ file, selected, onSelect, now }: { file: ConjFile | null; selected: number | null; onSelect: (i: number) => void; now: number }) {
  if (!file) return null
  const gen = Date.parse(file.generatedAt)
  const stale = now - gen > 12 * 3600_000
  return (
    <details className="acccheck">
      <summary>Close approaches under {file.thresholdKm} km</summary>
      <div className="hint">
        Screened {file.primaries} stations/SA objects against {file.secondaries} catalogue objects, {file.hours} h from {formatAge(ageMs(file.fromMs, now))}. {stale && <b className="warn">Old data · </b>}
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
    </details>
  )
}

import type { PassIndex } from '../rf/data'

export function PassImagePanel({ index, now }: { index: PassIndex | null; now: number }) {
  if (!index) return null
  return (
    <details className="acccheck">
      <summary>Weather images (own receiver)</summary>
      {index.images.length === 0 && <div className="hint">No images published yet.</div>}
      {index.images.slice(0, 5).map((im) => (
        <div key={im.file} className="hint">
          {im.name} · {tf.format(im.aosMs)} SAST · {formatAge(ageMs(im.losMs, now))}
        </div>
      ))}
      <div className="hint">Draped along the ground track without map projection: edges are approximate. Newest five shown; older than 24 h are faded.</div>
    </details>
  )
}
