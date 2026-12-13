import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'

const vert = /* glsl */ `
attribute float size;
attribute vec3 color;
varying vec3 vColor;
uniform float pr;
void main() {
  vColor = color;
  gl_PointSize = size * pr;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
const frag = /* glsl */ `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = smoothstep(1.0, 0.2, d);
  gl_FragColor = vec4(vColor, a);
}`

export type FillFn = (pos: Float32Array, col: Float32Array, size: Float32Array) => void

interface Props {
  count: number
  /** Fills positions (scene units), colours (0..1 rgb) and sizes (px). Called every `intervalMs`. */
  fill: FillFn
  intervalMs?: number
  /** Re-fill immediately when this changes (e.g. data or selection changed). */
  version?: unknown
  onPick?: (index: number) => void
}

/** Screen-space-sized glowing points with one draw call. Used by every Earth Watch layer. */
export function PointCloud({ count, fill, intervalMs = 1000, version, onPick }: Props) {
  const gl = useThree((s) => s.gl)
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(count), 1))
    return g
  }, [count])
  useEffect(() => () => geom.dispose(), [geom])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { pr: { value: 1 } },
      }),
    [],
  )
  useEffect(() => {
    mat.uniforms.pr.value = gl.getPixelRatio()
  }, [mat, gl])

  const fillRef = useRef(fill)
  useEffect(() => {
    fillRef.current = fill
  })
  const last = useRef(-Infinity)
  const run = (g: THREE.BufferGeometry) => {
    fillRef.current(
      (g.attributes.position as THREE.BufferAttribute).array as Float32Array,
      (g.attributes.color as THREE.BufferAttribute).array as Float32Array,
      (g.attributes.size as THREE.BufferAttribute).array as Float32Array,
    )
    for (const k of ['position', 'color', 'size']) (g.attributes[k] as THREE.BufferAttribute).needsUpdate = true
    g.computeBoundingSphere()
  }
  useEffect(() => {
    run(geom)
    last.current = performance.now()
  }, [geom, version])

  useFrame((state) => {
    const now = performance.now()
    if (now - last.current >= intervalMs) {
      last.current = now
      run(geom)
    }
    // Keep the pick radius roughly constant in pixels as the camera moves.
    state.raycaster.params.Points = { threshold: state.camera.position.length() * 0.012 }
  })

  const handle = (e: ThreeEvent<MouseEvent>) => {
    if (!onPick || e.index === undefined) return
    e.stopPropagation()
    // Several points can fall inside the threshold: take the one closest to the ray.
    let best = e.index
    let bestD = Infinity
    for (const hit of e.intersections) {
      if (hit.object === e.object && hit.index !== undefined && (hit.distanceToRay ?? Infinity) < bestD) {
        bestD = hit.distanceToRay ?? Infinity
        best = hit.index
      }
    }
    onPick(best)
  }

  if (count === 0) return null
  return <points geometry={geom} material={mat} frustumCulled={false} onClick={handle} />
}
