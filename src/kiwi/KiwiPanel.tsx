import { useState } from 'react'
import { KIWI_DIRECTORIES, KIWI_RECEIVERS, nearest } from './receivers'

// Sebokeng, as in CLAUDE.md.
const HOME = { lat: -26.59, lon: 27.84 }

/** Links to public KiwiSDR receivers. Opens nothing by itself and makes no network requests. */
export function KiwiPanel() {
  const [open, setOpen] = useState(false)
  const online = typeof navigator === 'undefined' ? true : navigator.onLine
  const list = nearest(KIWI_RECEIVERS, HOME.lat, HOME.lon)
  return (
    <>
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open}>KIWISDR</button>
      {open && (
        <div className="hud credits kiwi" role="dialog" aria-label="Public KiwiSDR receivers">
          <h3>KIWISDR RECEIVERS (ONLINE ONLY)</h3>
          <p className="hint">
            A KiwiSDR is a public software-defined radio you can listen to in a browser. These links need the internet and do not work offline.
            {!online && ' You are offline right now.'}
          </p>
          <h3>NEAR SOUTH AFRICA</h3>
          <ul>
            {list.map((r) => (
              <li key={r.url}>
                <a href={r.url} target="_blank" rel="noreferrer">{r.name}</a> · {Math.round(r.km)} km from Sebokeng
                <br />
                <span className="hint">{r.note} Last checked {r.checked}.</span>
              </li>
            ))}
          </ul>
          <h3>FIND MORE</h3>
          <ul>
            {KIWI_DIRECTORIES.map((d) => (
              <li key={d.url}>
                <a href={d.url} target="_blank" rel="noreferrer">{d.name}</a>: <span className="hint">{d.note}</span>
              </li>
            ))}
          </ul>
          <p className="hint">
            Each receiver belongs to a volunteer who sets their own limits (session time, slots). Be polite: one tab, no automation. HoloLab only links to them and never fetches their data.
          </p>
          <button className="btn" onClick={() => setOpen(false)}>CLOSE</button>
        </div>
      )}
    </>
  )
}
