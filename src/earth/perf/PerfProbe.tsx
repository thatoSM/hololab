import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AutoTrigger, PERF, shouldRender, type PerfStore } from './perf'

/** Lives inside <Canvas>: measures every rendered frame, and auto-engages performance mode when fps stays under 30. */
export function PerfProbe({ store, autoEnabled, onAuto }: { store: PerfStore; autoEnabled: boolean; onAuto: () => void }) {
  const trigger = useRef(new AutoTrigger())
  const started = useRef(performance.now())
  const lastCheck = useRef(0)
  const enabled = useRef(autoEnabled)
  const cb = useRef(onAuto)
  useEffect(() => {
    enabled.current = autoEnabled
    cb.current = onAuto
    if (!autoEnabled) trigger.current.reset()
  })
  useEffect(() => {
    const onVis = () => {
      store.resetClock()
      trigger.current.reset()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [store])
  useFrame(() => {
    const now = performance.now()
    const fps = store.frame(now)
    if (now - lastCheck.current >= 1000) {
      lastCheck.current = now
      if (enabled.current && trigger.current.feed(fps, now - started.current)) {
        trigger.current.reset()
        cb.current()
      }
    }
  })
  return null
}

/** Inside <Canvas frameloop="demand">: asks for a frame at most `fpsCap` times a second. */
export function FrameLimiter({ fpsCap = PERF.fpsCap }: { fpsCap?: number }) {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    let id = 0
    let last = 0
    const loop = (t: number) => {
      if (shouldRender(last, t, fpsCap)) {
        last = t
        invalidate()
      }
      id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [invalidate, fpsCap])
  return null
}

/** Reports the GPU name to the store (best effort; some browsers mask it). */
export function GpuInfo({ onGpu }: { onGpu: (name: string) => void }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    try {
      const ctx = gl.getContext()
      const ext = ctx.getExtension('WEBGL_debug_renderer_info')
      onGpu(ext ? String(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'hidden by browser')
    } catch {
      onGpu('unknown')
    }
  }, [gl, onGpu])
  return null
}
