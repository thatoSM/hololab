import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import type { PartDef } from './types'
import { explodedPosition } from './explode'

interface Props {
  part: PartDef
  selected: boolean
  /** Ref-like getter so the animation reads the current explode amount without re-rendering. */
  getExplode: () => number
  onSelect: (id: string) => void
}

/** A part that slides along its explode vector and can be hovered and clicked (raycast select). */
export function ExplodablePart({ part, selected, getExplode, onSelect }: Props) {
  const group = useRef<Group>(null)
  const [hovered, setHovered] = useState(false)
  const rest = part.position ?? [0, 0, 0]

  useFrame(() => {
    const g = group.current
    if (!g) return
    const [x, y, z] = explodedPosition(rest, part.explode, getExplode())
    g.position.set(x, y, z)
  })

  return (
    <group
      ref={group}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(part.id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      {part.render({ selected, hovered })}
    </group>
  )
}
