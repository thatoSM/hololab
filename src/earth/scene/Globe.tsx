import { useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import * as THREE from 'three'

const base = import.meta.env.BASE_URL

const vert = /* glsl */ `
varying vec2 vUv;
varying vec3 vN;
void main() {
  vUv = uv;
  vN = normal; // globe is never rotated, so object space == scene space
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
const frag = /* glsl */ `
uniform sampler2D dayMap;
uniform sampler2D nightMap;
uniform vec3 sunDir;
varying vec2 vUv;
varying vec3 vN;
void main() {
  float d = dot(normalize(vN), normalize(sunDir));
  float k = smoothstep(-0.1, 0.12, d);
  vec3 day = texture2D(dayMap, vUv).rgb;
  vec3 night = texture2D(nightMap, vUv).rgb;
  vec3 lit = day * (0.25 + 0.75 * max(d, 0.0));
  vec3 dark = day * 0.025 + night * vec3(1.5, 1.15, 0.7);
  vec3 twilight = vec3(0.9, 0.35, 0.15) * (1.0 - abs(k * 2.0 - 1.0)) * 0.1;
  gl_FragColor = vec4(mix(dark, lit, k) + twilight * k, 1.0);
  #include <colorspace_fragment>
}`

const atmoVert = `varying vec3 n; void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`
const atmoFrag = `varying vec3 n; void main(){ float i = pow(max(0.0, 0.72 - dot(n, vec3(0.,0.,1.))), 3.0); gl_FragColor = vec4(0.0, 0.7, 1.0, 1.0) * i; }`

/** Day/night Earth: NASA-derived textures from the three.js examples (MIT repo), city lights on the night side. */
export function Globe({ sunDir, onClick }: { sunDir: [number, number, number]; onClick?: (point: THREE.Vector3, dragPx: number) => void }) {
  const [day, night] = useLoader(THREE.TextureLoader, [`${base}textures/earth_atmos_2048.jpg`, `${base}textures/earth_lights_2048.png`])
  const uniforms = useMemo(() => {
    day.colorSpace = THREE.SRGBColorSpace
    night.colorSpace = THREE.SRGBColorSpace
    day.anisotropy = 8
    return { dayMap: { value: day }, nightMap: { value: night }, sunDir: { value: new THREE.Vector3() } }
  }, [day, night])
  uniforms.sunDir.value.set(...sunDir)
  return (
    <group>
      <mesh
        onClick={(e) => {
          e.stopPropagation()
          onClick?.(e.point, e.delta)
        }}
      >
        <sphereGeometry args={[1, 96, 64]} />
        <shaderMaterial vertexShader={vert} fragmentShader={frag} uniforms={uniforms} />
      </mesh>
      <mesh scale={1.025}>
        <sphereGeometry args={[1, 64, 48]} />
        <shaderMaterial transparent side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} vertexShader={atmoVert} fragmentShader={atmoFrag} />
      </mesh>
    </group>
  )
}
