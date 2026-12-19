import { useEffect, useRef, useState } from 'react'
import { describeGain, parseMeta, type MagnifyMeta } from './meta'
import './magnify.css'

const BASE = `${import.meta.env.BASE_URL}magnify/`

type State = { kind: 'loading' } | { kind: 'error'; msg: string } | { kind: 'ok'; meta: MagnifyMeta }

/** Side-by-side original vs motion-magnified clip, produced offline by tools/magnify/magnify.py. */
export function MagnifyLab() {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [playing, setPlaying] = useState(false)
  const a = useRef<HTMLVideoElement>(null)
  const b = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    let live = true
    fetch(`${BASE}meta.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j: unknown) => {
        const meta = parseMeta(j)
        if (live) setState(meta ? { kind: 'ok', meta } : { kind: 'error', msg: 'meta.json has an unexpected shape' })
      })
      .catch((e: unknown) => {
        if (live) setState({ kind: 'error', msg: e instanceof Error ? e.message : String(e) })
      })
    return () => { live = false }
  }, [])

  const toggle = () => {
    const vs = [a.current, b.current]
    if (playing) {
      vs.forEach((v) => v?.pause())
    } else {
      vs.forEach((v) => { if (v) v.currentTime = a.current?.currentTime ?? 0 })
      vs.forEach((v) => void v?.play())
    }
    setPlaying(!playing)
  }

  return (
    <div className="magnify">
      <div className="hud magnify-panel">
        <h2>MOTION LAB</h2>
        {state.kind === 'loading' && <p>Loading clip info...</p>}
        {state.kind === 'error' && (
          <p>Clip not available ({state.msg}). Run <code>tools/magnify/magnify.py</code> or check the files in <code>public/magnify</code>.</p>
        )}
        {state.kind === 'ok' && (
          <>
            <div className="magnify-videos">
              <figure>
                <video ref={a} src={`${BASE}input.mp4`} muted loop playsInline preload="auto" />
                <figcaption>ORIGINAL</figcaption>
              </figure>
              <figure>
                <video ref={b} src={`${BASE}magnified.mp4`} muted loop playsInline preload="auto" />
                <figcaption>MAGNIFIED x{state.meta.alpha}</figcaption>
              </figure>
            </div>
            <button className="btn" onClick={toggle}>{playing ? 'PAUSE' : 'PLAY BOTH'}</button>
            <p><b>{state.meta.title}</b></p>
            <p>{describeGain(state.meta)}</p>
            <p className="hint">
              Band {state.meta.bandHz[0]}-{state.meta.bandHz[1]} Hz, {state.meta.frames} frames at {state.meta.fps} fps.
              {' '}{state.meta.method}.
            </p>
            <p className="hint">Error: {state.meta.errorNote}</p>
            <p className="hint">Static offline clip (not live data). Licence: {state.meta.licence}. Source: {state.meta.source}.</p>
          </>
        )}
      </div>
    </div>
  )
}
