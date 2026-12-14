import { Suspense, useEffect, useRef, useState } from 'react'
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

/** Placeholder head used until public/avatar/guide.glb exists. The jaw still moves. */
function PlaceholderHead({ analyser }: { analyser: AnalyserNode | null }) {
  const group = useRef<THREE.Group>(null)
  const jaw = useRef<THREE.Mesh>(null)
  const lids = useRef<THREE.Mesh[]>([])
  const mouth = useMouth(analyser)
  useFrame(({ clock }, dt) => {
    if (!group.current || !jaw.current) return
    const t = clock.elapsedTime
    sway(group.current, t)
    const w = mouth(dt)
    jaw.current.scale.y = 0.15 + w.jawOpen * 1.1
    const b = blinkValue(t)
    for (const l of lids.current) if (l) l.scale.y = Math.max(0.05, 1 - b)
  })
  const holo = <meshBasicMaterial color="#00e5ff" wireframe transparent opacity={0.7} />
  return (
    <group ref={group}>
      <mesh><sphereGeometry args={[1, 24, 18]} />{holo}</mesh>
      {[-0.35, 0.35].map((x, i) => (
        <mesh key={x} ref={(m) => { if (m) lids.current[i] = m }} position={[x, 0.2, 0.88]}>
          <sphereGeometry args={[0.1, 12, 8]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}
      <mesh ref={jaw} position={[0, -0.4, 0.85]}>
        <boxGeometry args={[0.5, 0.2, 0.1]} />
        <meshBasicMaterial color="#00e5ff" />
      </mesh>
    </group>
  )
}

/** The exported Avaturn model. Drives ARKit blendshapes by name. */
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

export function GuideAvatar({ analyser }: { analyser: AnalyserNode | null }) {
  const [hasGlb, setHasGlb] = useState(false)
  useEffect(() => { void glbExists().then(setHasGlb) }, [])
  return (
    <Canvas camera={{ position: [0, 0, 3], fov: 40 }} dpr={[1, 1.5]}>
      <ambientLight intensity={1.2} />
      <Suspense fallback={null}>{hasGlb ? <GlbHead analyser={analyser} /> : <PlaceholderHead analyser={analyser} />}</Suspense>
    </Canvas>
  )
}
