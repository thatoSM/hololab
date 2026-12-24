import { useEffect, useRef, useState, type ElementRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html, type OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { latLonToScene } from '../geo'
import { MIN_DIST, viewBox, viewQuery, webcamLabel, type View, type Webcam } from './data'

type Controls = RefObject<ElementRef<typeof OrbitControls> | null>

/**
 * While the webcam layer is on: reports the area in view, lets the camera come down to city height,
 * and slows rotate/zoom to match. Restores the normal camera when switched off.
 */
export function ViewTracker({ controls, onView, onDist }: { controls: Controls; onView: (v: View | null) => void; onDist: (d: number) => void }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const last = useRef('')

  useEffect(() => {
    const c = controls.current
    if (!c) return
    const before = { min: c.minDistance, rotate: c.rotateSpeed, zoom: c.zoomSpeed, near: camera.near }
    c.minDistance = MIN_DIST
    return () => {
      c.minDistance = before.min
      c.rotateSpeed = before.rotate
      c.zoomSpeed = before.zoom
      camera.near = before.near
      camera.updateProjectionMatrix()
      c.update()
      onView(null)
    }
  }, [controls, camera, onView])

  useEffect(() => {
    last.current = ''
    invalidate()
  }, [invalidate])

  useFrame(() => {
    const c = controls.current
    if (!c) return
    const dist = camera.position.length()
    const alt = dist - 1
    c.rotateSpeed = THREE.MathUtils.clamp(alt * 1.2, 0.003, 0.5)
    c.zoomSpeed = THREE.MathUtils.clamp((4 * alt) / dist, 0.02, 0.7)
    const near = Math.min(0.01, alt / 4)
    if (Math.abs(near - camera.near) > near * 0.2) {
      camera.near = near
      camera.updateProjectionMatrix()
    }
    const p = camera.position
    const lat = (Math.asin(p.y / dist) * 180) / Math.PI
    const lon = (Math.atan2(-p.z, p.x) * 180) / Math.PI
    const view = viewBox(lat, lon, dist, camera.fov, size.width / size.height)
    const key = view ? viewQuery(view) : 'far'
    if (key !== last.current) {
      last.current = key
      onView(view)
      onDist(dist)
    }
  })
  return null
}

function Pin({ cam, now, onPick }: { cam: Webcam; now: number; onPick: (c: Webcam) => void }) {
  const [pos] = useState(() => new THREE.Vector3(...latLonToScene(cam.lat, cam.lon, 0.5)))
  const [visible, setVisible] = useState(true)
  // Html is drawn over the canvas, so hide pins that are round the back of the globe.
  useFrame(({ camera }) => {
    const v = camera.position.dot(pos) > pos.lengthSq()
    if (v !== visible) setVisible(v)
  })
  const many = cam.clusterSize > 1
  const label = many ? `${cam.clusterSize} cameras near ${cam.title}` : `${cam.title}, ${webcamLabel(cam, now)}`
  return (
    <Html position={pos} center zIndexRange={[4, 0]} style={{ display: visible ? 'block' : 'none' }}>
      <button className={`cam-pin ${many ? 'many' : ''}`} title={label} aria-label={label} onClick={() => onPick(cam)}>
        {many ? cam.clusterSize : '◉'}
      </button>
    </Html>
  )
}

export function WebcamPins({ cams, now, onPick }: { cams: Webcam[]; now: number; onPick: (c: Webcam) => void }) {
  return (
    <>
      {cams.map((c) => (
        <Pin key={`${c.id}:${c.lat}:${c.lon}`} cam={c} now={now} onPick={onPick} />
      ))}
    </>
  )
}
