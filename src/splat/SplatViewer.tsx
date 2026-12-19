import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark'
import { acceptedExtension, checkFile, checkSplatCount, DEFAULT_BUDGET, pixelRatio, shouldRender } from './budget'
import './splat.css'

const SAMPLE_URL = '/splats/hololab-satellite.splat'
type Source = { kind: 'sample' } | { kind: 'file'; file: File }

/** Opt-in Gaussian splat viewer. Lives in its own lazy chunk; nothing here loads until the user presses LOAD. */
export default function SplatViewer() {
  const host = useRef<HTMLDivElement>(null)
  const [source, setSource] = useState<Source | null>(null)
  const [status, setStatus] = useState('Viewer is off. Nothing has been downloaded or sent to the GPU.')
  const [stats, setStats] = useState<{ splats: number; fps: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!source || !host.current) return
    const el = host.current
    const b = DEFAULT_BUDGET
    let disposed = false
    setError(null)
    setStats(null)
    setStatus('Loading…')

    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
    renderer.setPixelRatio(pixelRatio(window.devicePixelRatio, b))
    renderer.setSize(el.clientWidth, el.clientHeight)
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(55, el.clientWidth / el.clientHeight, 0.05, 500)
    camera.position.set(3.5, 2, 5)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    const spark = new SparkRenderer({ renderer, maxStdDev: b.maxStdDev })
    scene.add(spark)
    let mesh: SplatMesh | null = null

    const fail = (msg: string) => { if (!disposed) { setError(msg); setStatus('Not loaded.') } }
    const onLoaded = (m: SplatMesh) => {
      if (disposed) return
      const v = checkSplatCount(m.numSplats, b)
      if (!v.ok) { scene.remove(m); m.dispose(); mesh = null; fail(v.reason); return }
      setStatus(`Showing ${source.kind === 'sample' ? 'sample scene' : source.file.name}`)
      setStats({ splats: m.numSplats, fps: 0 })
    }
    const make = (opts: ConstructorParameters<typeof SplatMesh>[0]) => {
      mesh = new SplatMesh({ ...opts, onLoad: onLoaded })
      mesh.rotation.x = Math.PI // .splat/.ply scenes are y-down
      scene.add(mesh)
    }
    if (source.kind === 'sample') make({ url: SAMPLE_URL })
    else {
      const f = source.file
      const ok = acceptedExtension(f.name) ? checkFile(f.size, b) : ({ ok: false, reason: 'Use a .ply, .spz, .splat, .ksplat or .sog file.' } as const)
      if (!ok.ok) fail(ok.reason)
      else f.arrayBuffer().then((buf) => { if (!disposed) make({ fileBytes: buf, fileName: f.name }) }).catch(() => fail('Could not read that file.'))
    }

    let last = 0, frames = 0, tick = performance.now(), raf = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (!shouldRender(now, last, b.maxFps)) return
      last = now
      controls.update()
      renderer.render(scene, camera)
      frames++
      if (now - tick >= 1000) {
        const fps = Math.round((frames * 1000) / (now - tick))
        setStats((s) => (s ? { ...s, fps } : s))
        frames = 0; tick = now
      }
    }
    raf = requestAnimationFrame(loop)
    const onResize = () => {
      renderer.setSize(el.clientWidth, el.clientHeight)
      camera.aspect = el.clientWidth / el.clientHeight
      camera.updateProjectionMatrix()
    }
    window.addEventListener('resize', onResize)

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      controls.dispose()
      mesh?.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [source])

  return (
    <div className="splat">
      <div ref={host} className="splat-host" />
      <div className="hud splat-panel">
        <h3>SPLAT VIEWER</h3>
        <div className="kind">GAUSSIAN SPLATTING · OPT-IN · GPU-CAPPED</div>
        <p>{status}</p>
        {error && <p className="warn" role="alert">{error}</p>}
        {stats && <p>{stats.splats.toLocaleString()} splats · {stats.fps} fps (cap {DEFAULT_BUDGET.maxFps})</p>}
        <button className="btn" onClick={() => setSource({ kind: 'sample' })}>LOAD SAMPLE SCENE</button>
        <label className="btn splat-file">
          OPEN A LOCAL FILE
          <input type="file" accept=".ply,.spz,.splat,.ksplat,.sog" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setSource({ kind: 'file', file: f }); e.target.value = '' }} />
        </label>
        {source && <button className="btn" onClick={() => { setSource(null); setStats(null); setError(null); setStatus('Viewer is off. GPU memory released.') }}>UNLOAD</button>}
        <p className="hint">
          Caps: {DEFAULT_BUDGET.maxSplats.toLocaleString()} splats, {DEFAULT_BUDGET.maxFileBytes / 1048576} MB file, pixel ratio {DEFAULT_BUDGET.maxPixelRatio}, {DEFAULT_BUDGET.maxFps} fps. Files stay on your computer. Drag to orbit, scroll to zoom.
        </p>
      </div>
    </div>
  )
}
