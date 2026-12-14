import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { blinkValue, idleSway, mouthWeights, openingFromRms, rms, smoothMouth } from './lipsync'

export const GLB_URL = '/avatar/guide.glb'

/** The host serves index.html for unknown paths (SPA fallback), so check the glTF magic bytes. */
async function glbExists(): Promise<boolean> {
  try {
    const r = await fetch(GLB_URL, { headers: { Range: 'bytes=0-3' } })
    if (!r.ok) return false
    return new TextDecoder().decode((await r.arrayBuffer()).slice(0, 4)) === 'glTF'
  } catch {
    return false
  }
}

function useMouth(analyser: AnalyserNode | null) {
  const buf = useRef(new Float32Array(1024))
  const open = useRef(0)
  return (dt: number) => {
    let target = 0
    if (analyser) {
      analyser.getFloatTimeDomainData(buf.current as Float32Array<ArrayBuffer>)
      target = openingFromRms(rms(buf.current))
    }
    open.current = smoothMouth(open.current, target, dt)
    return mouthWeights(open.current)
  }
}

function setMorphs(root: THREE.Object3D, weights: Record<string, number>) {
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.morphTargetDictionary || !m.morphTargetInfluences) return
    for (const [k, v] of Object.entries(weights)) {
      const i = m.morphTargetDictionary[k]
      if (i !== undefined) m.morphTargetInfluences[i] = v
    }
  })
}

function sway(g: THREE.Object3D, t: number) {
  const s = idleSway(t)
  g.rotation.set(s.pitch, s.yaw, s.roll)
}

/** Original stylised holographic guide, built from primitives (no real person, no third-party assets). */
function StylisedHead({ analyser }: { analyser: AnalyserNode | null }) {
  const group = useRef<THREE.Group>(null)
  const jaw = useRef<THREE.Mesh>(null)
  const eyes = useRef<THREE.Mesh[]>([])
  const ring = useRef<THREE.Mesh>(null)
  const mouth = useMouth(analyser)
  useFrame(({ clock }, dt) => {
    if (!group.current || !jaw.current) return
    const t = clock.elapsedTime
    sway(group.current, t)
    const w = mouth(dt)
    jaw.current.scale.y = 0.2 + w.jawOpen * 1.6
    const b = blinkValue(t)
    for (const e of eyes.current) if (e) e.scale.y = Math.max(0.06, 1 - b)
    if (ring.current) ring.current.rotation.z = t * 0.6
  })
  return (
    <group ref={group}>
      <mesh scale={[1, 1.1, 0.95]}>
        <icosahedronGeometry args={[1, 2]} />
        <meshBasicMaterial color="#00e5ff" wireframe transparent opacity={0.55} />
      </mesh>
      <mesh scale={[0.94, 1.04, 0.9]}>
        <icosahedronGeometry args={[1, 2]} />
        <meshBasicMaterial color="#04202c" />
      </mesh>
      <mesh position={[0, 0.2, 0.78]}>
        <boxGeometry args={[1.3, 0.38, 0.2]} />
        <meshBasicMaterial color="#001018" />
      </mesh>
      {[-0.32, 0.32].map((x, i) => (
        <mesh key={x} ref={(m) => { if (m) eyes.current[i] = m }} position={[x, 0.2, 0.9]}>
          <capsuleGeometry args={[0.07, 0.12, 4, 8]} />
          <meshBasicMaterial color="#7df9ff" />
        </mesh>
      ))}
      <mesh ref={jaw} position={[0, -0.38, 0.88]}>
        <boxGeometry args={[0.5, 0.1, 0.08]} />
        <meshBasicMaterial color="#00e5ff" />
      </mesh>
      <mesh position={[0, 1.25, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.4, 8]} />
        <meshBasicMaterial color="#00e5ff" />
      </mesh>
      <mesh position={[0, 1.5, 0]}>
        <sphereGeometry args={[0.07, 12, 8]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh ref={ring} rotation={[1.2, 0, 0]}>
        <torusGeometry args={[1.35, 0.012, 6, 64]} />
        <meshBasicMaterial color="#00e5ff" transparent opacity={0.6} />
      </mesh>
    </group>
  )
}

/** Optional override: the model exported to public/avatar/guide.glb. Drives ARKit blendshapes by name. */
function GlbHead({ analyser }: { analyser: AnalyserNode | null }) {
  const { scene } = useGLTF(GLB_URL)
  const group = useRef<THREE.Group>(null)
  const mouth = useMouth(analyser)
  useFrame(({ clock }, dt) => {
    if (!group.current) return
    const t = clock.elapsedTime
    sway(group.current, t)
    const b = blinkValue(t)
    setMorphs(scene, { ...mouth(dt), eyeBlinkLeft: b, eyeBlinkRight: b })
  })
  return <group ref={group}><primitive object={scene} /></group>
}

/** True once public/avatar/guide.glb is confirmed to exist. Falls back to false (stylised avatar) on any error. */
export function useHasGlb(): boolean {
  const [hasGlb, setHasGlb] = useState(false)
  useEffect(() => { void glbExists().then(setHasGlb) }, [])
  return hasGlb
}

class GlbBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

export function GuideAvatar({ analyser, hasGlb }: { analyser: AnalyserNode | null; hasGlb: boolean }) {
  return (
    <Canvas camera={{ position: [0, 0, 3], fov: 40 }} dpr={[1, 1.5]}>
      <ambientLight intensity={1.2} />
      <Suspense fallback={null}>{hasGlb ? <GlbBoundary fallback={<StylisedHead analyser={analyser} />}><GlbHead analyser={analyser} /></GlbBoundary> : <StylisedHead analyser={analyser} />}</Suspense>
    </Canvas>
  )
}
