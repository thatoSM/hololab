import { useEffect, useMemo, useState } from 'react'
import { compass, nextVisiblePass, MAX_SUN_ELEVATION_DEG, MIN_VISIBLE_ELEVATION_DEG } from '../sat/passes'
import { OBSERVER } from '../geo'
import type { Sat } from '../sat/propagate'

const sast = new Intl.DateTimeFormat('en-ZA', { timeZone: 'Africa/Johannesburg', weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
const LEAD_MS = 10 * 60_000

/** Next naked-eye pass over the observer, with an optional browser notification 10 min before. */
export function PassInfo({ sat, now }: { sat: Sat; now: number }) {
  // Recompute every 5 minutes of wall time, or when the satellite changes.
  const bucket = Math.floor(now / 300_000)
  const pass = useMemo(() => nextVisiblePass(sat, bucket * 300_000, 48), [sat, bucket])
  const [notify, setNotify] = useState(false)
  const [perm, setPerm] = useState<string>(() => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission))

  useEffect(() => {
    if (!notify || !pass || perm !== 'granted') return
    const delay = pass.startMs - LEAD_MS - Date.now()
    if (delay < 0 || delay > 2 ** 31 - 1) return
    const id = setTimeout(() => {
      new Notification(`${sat.name} visible soon over ${OBSERVER.name}`, {
        body: `Starts ${sast.format(pass.startMs)} SAST, peaks ${Math.round(pass.maxVisibleElDeg ?? pass.maxElDeg)}° in the ${compass(pass.riseAzDeg)}.`,
      })
    }, delay)
    return () => clearTimeout(id)
  }, [notify, pass, perm, sat.name])

  const toggle = async () => {
    if (!notify && typeof Notification !== 'undefined' && Notification.permission === 'default') setPerm(await Notification.requestPermission())
    setNotify((v) => !v)
  }

  return (
    <div className="acc">
      <div>NEXT VISIBLE PASS · {OBSERVER.name.toUpperCase()}</div>
      {pass ? (
        <>
          <div><b>{sast.format(pass.startMs)}</b> SAST (±30 s)</div>
          <div>Duration above horizon <b>{Math.round((pass.endMs - pass.startMs) / 60_000)} min</b></div>
          <div>Rises <b>{compass(pass.riseAzDeg)}</b> · sets <b>{compass(pass.setAzDeg)}</b> · peak <b>{Math.round(pass.maxElDeg)}°</b></div>
        </>
      ) : (
        <div className="hint">None in the next 48 h.</div>
      )}
      <div className="hint">
        Visible = above {MIN_VISIBLE_ELEVATION_DEG}°, satellite sunlit, sun below {MAX_SUN_ELEVATION_DEG}°. Uses the same element set as the position above, so the error grows with its age.
      </div>
      <label className="hint">
        <input type="checkbox" checked={notify && perm === 'granted'} disabled={perm === 'unsupported' || perm === 'denied'} onChange={toggle} /> Notify me 10 min before
        {perm === 'denied' && ' (notifications blocked in browser)'}
        {perm === 'unsupported' && ' (not supported here)'}
      </label>
      <div className="hint">Works only while this tab stays open.</div>
    </div>
  )
}
