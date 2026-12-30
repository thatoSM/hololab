import { useEffect, useMemo, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { atmoFrag, globeFrag, vert } from './shaders'
import { textureUrl, type Tier } from './textures'
import { withClouds } from './clouds'

const base = import.meta.env.BASE_URL
const NAMES = ['day', 'night', 'brc', 'wat'] as const
type Maps = Record<(typeof NAMES)[number], THREE.Texture>

/** One-pixel stand-in, so the globe (and its click handler) exists before any picture has arrived. */
function solid(r: number, g: number, b: number): THREE.DataTexture {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1)
  t.needsUpdate = true
  return t
}

const noRaycast = () => null

function setup(t: THREE.Texture, name: string, anisotropy: number) {
  if (name === 'day' || name === 'night') t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = anisotropy
  t.wrapS = THREE.RepeatWrapping
  return t
}

/** 2K first, then the wanted size. A failed swap keeps what is already on screen. */
function useEarthMaps(tier: Tier, anisotropy: number): Partial<Maps> {
  const [maps, setMaps] = useState<Partial<Maps>>({})
  useEffect(() => {
    let alive = true
    const loader = new THREE.TextureLoader()
    const load = async (size: Tier) => {
      await Promise.all(
        NAMES.map(async (name) => {
          const t = setup(await loader.loadAsync(textureUrl(base, name, size)), name, anisotropy)
          if (!alive) return t.dispose()
          setMaps((m) => {
            // Never replace a bigger picture with the small first one.
            const old = m[name]
            if (size === '2k' && tier !== '2k' && old) return m
            old?.dispose()
            return { ...m, [name]: t }
          })
        }),
      )
    }
    load('2k')
      .then(() => (alive && tier !== '2k' ? load(tier) : undefined))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [tier, anisotropy])
  return maps
}

interface Props {
  sunDir: [number, number, number]
  tier?: Tier
  clouds?: boolean
  /** Recent satellite picture. Without it the stored clouds in the relief picture are used. */
  cloudImage?: CanvasImageSource | null
  onClick?: (point: THREE.Vector3, dragPx: number) => void
}

export function Globe({ sunDir, tier = '2k', clouds = true, cloudImage = null, onClick }: Props) {
  const anisotropy = useThree((s) => Math.min(8, s.gl.capabilities?.getMaxAnisotropy?.() ?? 1))
  const maps = useEarthMaps(tier, anisotropy)
  const blank = useMemo(() => ({ day: solid(12, 30, 60), night: solid(0, 0, 0), brc: solid(0, 128, 0), wat: solid(0, 0, 0) }), [])
  // Own material objects: a `uniforms` prop is copied by react-three-fiber, so later picture swaps would not reach it.
  const { globe, atmosphere } = useMemo(() => {
    const sun = { value: new THREE.Vector3(1, 0, 0) }
    const cam = { value: new THREE.Vector3() }
    return {
      globe: new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: globeFrag, uniforms: { day: { value: blank.day as THREE.Texture }, night: { value: blank.night as THREE.Texture }, brc: { value: blank.brc as THREE.Texture }, wat: { value: blank.wat as THREE.Texture }, sun, cam } }),
      atmosphere: new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: atmoFrag, uniforms: { sun, cam }, transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    }
  }, [blank])
  globe.uniforms.sun.value.set(...sunDir)

  // Relief, roughness and clouds share one picture: rebuild it when the clouds change.
  const cloudFree = (maps.day?.image as CanvasImageSource | undefined) ?? null
  const brc = useMemo(() => (maps.brc ? withClouds(maps.brc, clouds, cloudImage, cloudFree) : null), [maps.brc, clouds, cloudImage, cloudFree])
  useEffect(
    () => () => {
      if (brc && brc !== maps.brc) brc.dispose()
    },
    [brc, maps.brc],
  )
  globe.uniforms.day.value = maps.day ?? blank.day
  globe.uniforms.night.value = maps.night ?? blank.night
  globe.uniforms.wat.value = maps.wat ?? blank.wat
  globe.uniforms.brc.value = brc ?? blank.brc

  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => invalidate(), [maps, brc, invalidate])
  useFrame(({ camera }) => {
    globe.uniforms.cam.value.copy(camera.position)
  })

  return (
    <group>
      <mesh
        name="globe"
        onClick={(e) => {
          e.stopPropagation()
          onClick?.(e.point, e.delta)
        }}
      >
        <sphereGeometry args={[1, 128, 96]} />
        <primitive object={globe} attach="material" />
      </mesh>
      <mesh name="atmosphere" raycast={noRaycast}>
        <sphereGeometry args={[1.14, 96, 64]} />
        <primitive object={atmosphere} attach="material" />
      </mesh>
    </group>
  )
}
