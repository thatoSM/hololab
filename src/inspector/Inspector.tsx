import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls, Stars } from '@react-three/drei'
import type { PartDef } from './types'
import { ExplodablePart } from './ExplodablePart'
import { approach } from './explode'
import { Hud } from './Hud'

function ExplodeDriver({ target, value }: { target: boolean; value: { current: number } }) {
  useFrame((_, dt) => {
    value.current = approach(value.current, target ? 1 : 0, dt, 3)
  })
  return null
}

interface Props {
  title: string
  parts: PartDef[]
  /** Extra scene content (lights, platform, etc.). */
  children?: ReactNode
  cameraPosition?: [number, number, number]
}

/** Reusable device inspector: orbit/zoom, click-to-select parts, exploded view, sci-fi HUD. */
export function Inspector({ title, parts, children, cameraPosition = [7, 4.5, 10] }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [exploded, setExploded] = useState(false)
  const explode = useRef(0)
  const selected = parts.find((p) => p.id === selectedId) ?? null

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedId(null)
      if (e.key === 'e' || e.key === 'E') setExploded((v) => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="inspector">
      <Canvas camera={{ position: cameraPosition, fov: 45 }} onPointerMissed={() => setSelectedId(null)}>
        <color attach="background" args={['#02060d']} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[6, 8, 5]} intensity={1.6} />
        <pointLight position={[-6, -2, -4]} intensity={30} color="#00e5ff" />
        <Environment resolution={256}>
          <Lightformer intensity={3} position={[0, 5, -6]} scale={[12, 4, 1]} />
          <Lightformer intensity={2} color="#00e5ff" position={[-6, 1, 3]} scale={[6, 6, 1]} />
          <Lightformer intensity={1.5} position={[6, -2, 4]} scale={[6, 3, 1]} />
        </Environment>
        <Stars radius={60} depth={30} count={1500} factor={3} fade />
        <ExplodeDriver target={exploded} value={explode} />
        {parts.map((p) => (
          <ExplodablePart
            key={p.id}
            part={p}
            selected={p.id === selectedId}
            getExplode={() => explode.current}
            onSelect={setSelectedId}
          />
        ))}
        {children}
        <OrbitControls enableDamping makeDefault />
      </Canvas>
      <Hud
        title={title}
        parts={parts}
        selected={selected}
        exploded={exploded}
        onToggleExplode={() => setExploded((v) => !v)}
        onSelect={setSelectedId}
      />
    </div>
  )
}
