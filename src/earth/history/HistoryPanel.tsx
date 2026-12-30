import { formatAge, formatKm } from '../freshness'
import { IMAGING_NORAD, sceneFor, type Scene } from './catalogue'
import { HISTORY_DAYS, MIN_OVERHEAD_DEG } from './overflights'
import type { History, Place } from './useHistory'
import { Problem } from '../../Problem'
import './history.css'

const sast = new Intl.DateTimeFormat('en-ZA', { timeZone: 'Africa/Johannesburg', weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })

function Picture({ scene, now }: { scene: Scene; now: number }) {
  const year = new Date(scene.timeMs).getUTCFullYear()
  const sentinel = scene.platform.startsWith('sentinel')
  return (
    <figure>
      <a href={scene.previewUrl} target="_blank" rel="noreferrer">
        <img src={scene.previewUrl} alt={`${scene.platform} picture taken ${sast.format(scene.timeMs)} SAST`} loading="lazy" />
      </a>
      <figcaption className="hint">
        <b>{scene.platform.toUpperCase()}</b> · {sentinel ? 'imaging run started ' : ''}{sast.format(scene.timeMs)} SAST · {formatAge(now - scene.timeMs)}
        <br />
        Cloud cover {scene.cloudPct == null ? 'not given' : `${Math.round(scene.cloudPct)}%`} (for the whole satellite scene, not just this square)
        <br />
        {sentinel ? `Contains modified Copernicus Sentinel data ${year}` : 'Landsat courtesy of the U.S. Geological Survey'} · via Microsoft Planetary Computer
      </figcaption>
    </figure>
  )
}

export function HistoryPanel({ place, history, now, onClose }: { place: Place | null; history: History | null; now: number; onClose: () => void }) {
  return (
    <aside className="hud ew-right history">
      <h3>
        What passed over here?
        <button className="x" onClick={onClose} aria-label="Close">×</button>
      </h3>
      {!place && <p className="hint">Click a place on the globe.</p>}
      {place && (
        <p className="hint">
          {place.lat.toFixed(2)}°, {place.lon.toFixed(2)}° · last {HISTORY_DAYS} days
        </p>
      )}
      {history && <Results history={history} now={now} />}
    </aside>
  )
}

function Results({ history, now }: { history: History; now: number }) {
  const { sats, scenes } = history
  return (
    <>
      <h3>Pictures</h3>
      {scenes == null && <div className="hint">Searching the picture catalogue…</div>}
      {history.sceneError && <Problem what="Pictures" detail={history.sceneError} />}
      {scenes?.length === 0 && !history.sceneError && <div className="hint">No Sentinel-2 or Landsat picture of this place in the last {HISTORY_DAYS} days.</div>}
      {scenes?.map((s) => <Picture key={s.id} scene={s} now={now} />)}

      {scenes != null && !history.sceneError && <div className="hint">Each picture is about 10 km across, centred on your click. Landsat pictures usually reach the catalogue a week or more late, so recent Landsat passes may show none yet.</div>}

      <h3>Satellites</h3>
      {sats == null && <div className="hint">Working out the orbits…</div>}
      {history.satError && <Problem what="Satellite passes" detail={history.satError} />}
      {sats != null && (
        <div className="hint">
          {sats.length} of {history.searched} satellites rose more than {MIN_OVERHEAD_DEG}° above the horizon here. Starlink and geostationary satellites are not included.
        </div>
      )}
      {sats?.map((s) => {
        const imaging = IMAGING_NORAD.has(s.norad)
        const worstKm = Math.max(...s.passes.map((p) => p.estErrorKm))
        return (
          <details key={s.norad}>
            <summary>
              {s.name}
              <small> {s.passes.length} pass{s.passes.length === 1 ? '' : 'es'}{imaging ? ' · takes pictures' : ''}</small>
            </summary>
            <div className="hint">
              Element set {formatAge(now - s.epochMs)}. Est. position error up to ± {formatKm(worstKm)} (rule of thumb).
              {!imaging && ' No public picture source used for this satellite.'}
            </div>
            <ul>
              {[...s.passes].reverse().map((p) => (
                <li key={p.timeMs} className="hint">
                  {sast.format(p.timeMs)} SAST · {Math.round(p.maxElDeg)}° high
                  {imaging && scenes && !history.sceneError && (sceneFor(scenes, s.norad, p.timeMs) ? ' · picture above' : ' · no picture found')}
                </li>
              ))}
            </ul>
          </details>
        )
      })}
      <div className="hint">Passes are calculated backwards from today's element sets, not recorded. A satellite that changed orbit this week will be wrong.</div>
    </>
  )
}
