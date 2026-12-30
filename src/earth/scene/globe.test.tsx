import ReactThreeTestRenderer from '@react-three/test-renderer'
import * as THREE from 'three'
import { describe, expect, test, vi } from 'vitest'
import { latLonToScene } from '../geo'
import { Globe } from './Globe'
import { pickTier, textureUrl } from './textures'

// No pictures in a test: the globe must work (and take clicks) without them.
vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(() => new Promise(() => undefined))

const ray = (from: THREE.Vector3) => new THREE.Raycaster(from, from.clone().negate().normalize())

describe('Globe', () => {
  test('a click hits the globe surface and passes on point and drag distance', async () => {
    const onClick = vi.fn()
    const r = await ReactThreeTestRenderer.create(<Globe sunDir={[1, 0, 0]} onClick={onClick} />)
    const globe = r.scene.findByProps({ name: 'globe' })
    const point = new THREE.Vector3(...latLonToScene(-26.59, 27.84))
    await r.fireEvent(globe, 'click', { point, delta: 2, stopPropagation: () => undefined })
    expect(onClick).toHaveBeenCalledWith(point, 2)
    await r.unmount()
  })

  test('the atmosphere never catches a click and the globe keeps radius 1', async () => {
    const r = await ReactThreeTestRenderer.create(<Globe sunDir={[1, 0, 0]} />)
    const mesh = (name: string) => r.scene.findByProps({ name }).instance as unknown as THREE.Mesh
    for (const n of ['globe', 'atmosphere']) mesh(n).updateMatrixWorld()
    const from = new THREE.Vector3(0, 0, 3)
    expect(ray(from).intersectObject(mesh('atmosphere'))).toHaveLength(0)
    expect(ray(from).intersectObject(mesh('globe'))[0].point.length()).toBeCloseTo(1, 2)
    await r.unmount()
  })
})

// Satellites, flights and quakes are placed with this function: these values must not move.
describe('scene positions', () => {
  test.each([
    [0, 0, 0, [1, 0, 0]],
    [0, 90, 0, [0, 0, -1]],
    [90, 0, 0, [0, 1, 0]],
    [-26.59, 27.84, 0, [0.79075, -0.44760, -0.41764]],
    [0, 0, 6371, [2, 0, 0]],
  ])('lat %f lon %f alt %f', (lat, lon, alt, want) => {
    latLonToScene(lat, lon, alt).forEach((v, i) => expect(v).toBeCloseTo(want[i], 4))
  })
})

describe('picture size', () => {
  const t = { maxTexture: 16384, lowData: false, reduced: false, screenWidth: 1920 }
  test('follows the graphics card, the screen and the data mode', () => {
    expect(pickTier(t)).toBe('8k')
    expect(pickTier({ ...t, maxTexture: 4096 })).toBe('4k')
    expect(pickTier({ ...t, reduced: true })).toBe('4k')
    expect(pickTier({ ...t, screenWidth: 390 })).toBe('4k')
    expect(pickTier({ ...t, lowData: true })).toBe('2k')
  })
  test('relief and water stop at 4K', () => {
    expect(textureUrl('/', 'day', '8k')).toBe('/earth/day_8k.webp')
    expect(textureUrl('/', 'brc', '8k')).toBe('/earth/brc_4k.jpg')
  })
})
