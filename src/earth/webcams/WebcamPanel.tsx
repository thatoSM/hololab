import { useEffect } from 'react'
import { Problem } from '../../Problem'
import { CITIES, isLive, webcamLabel, type View, type Webcam } from './data'
import type { WebcamFeed } from './useWebcams'

/** Windy's required acknowledgement, with both links (terms of use, "Attribution"). */
export function WindyCredit() {
  return (
    <div className="windy-credit">
      Webcams provided by{' '}
      <a href="https://www.windy.com" target="_blank" rel="noopener">
        windy.com
      </a>{' '}
      -{' '}
      <a href="https://www.windy.com/webcams/add" target="_blank" rel="noopener">
        add new webcam
      </a>
    </div>
  )
}

export function WebcamPanel({ feed, view, now, onCity, onOpen }: { feed: WebcamFeed; view: View | null; now: number; onCity: (lat: number, lon: number) => void; onOpen: (c: Webcam) => void }) {
  return (
    <details className="acccheck" open>
      <summary>Public webcams</summary>
      <div className="cam-cities">
        {CITIES.map((c) => (
          <button key={c.name} className="btn" onClick={() => onCity(c.lat, c.lon)}>
            {c.name}
          </button>
        ))}
      </div>
      {!view && <div className="hint">Zoom in (or pick a city) to load the cameras in view.</div>}
      {view && feed.status === 'loading' && <div className="hint">Loading cameras…</div>}
      {view && feed.status === 'ok' && feed.data.length === 0 && <div className="hint">No cameras listed in this area.</div>}
      {feed.error && <Problem what="Webcams" detail={feed.error} />}
      <ul className="cams">
        {feed.data.map((c) => (
          <li key={c.id}>
            {c.thumbnail && (
              <a href={c.page} target="_blank" rel="noopener" title="Open on windy.com">
                <img src={c.thumbnail} alt="" loading="lazy" onError={() => feed.renew(c.id)} />
              </a>
            )}
            <button onClick={() => onOpen(c)}>
              {c.title}
              <small className={isLive(c, now) ? 'live' : ''}>
                {webcamLabel(c, now)}
                {c.clusterSize > 1 && ` · ${c.clusterSize} cameras here, zoom in`}
              </small>
            </button>
          </li>
        ))}
      </ul>
      <WindyCredit />
    </details>
  )
}

/** Windy's own embedded player, unmodified (advertising on the free tier must not be blocked). */
export function WebcamPlayer({ cam, now, onClose }: { cam: Webcam; now: number; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const live = isLive(cam, now)
  const src = live ? cam.livePlayer : cam.dayPlayer
  return (
    <div className="hud cam-player" role="dialog" aria-label={cam.title}>
      <h3>
        {cam.title}
        <button className="x" onClick={onClose} aria-label="Close">
          ×
        </button>
      </h3>
      <div className="kind">
        WEBCAM · <span className={live ? 'live' : ''}>{webcamLabel(cam, now)}</span>
        {!live && src && ' · player shows the past day as a timelapse'}
      </div>
      {src ? <iframe src={src} title={cam.title} allow="autoplay; fullscreen" /> : <div className="hint">No embeddable player for this camera.</div>}
      <div className="hint">Position as listed by Windy: assume about ±1 km (not checked).</div>
      <a className="hint" href={cam.page} target="_blank" rel="noopener">
        Camera page on windy.com ↗
      </a>
      <WindyCredit />
    </div>
  )
}
