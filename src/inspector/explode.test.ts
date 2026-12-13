import { expect, test } from 'vitest'
import { approach, ease, explodedPosition } from './explode'

test('ease clamps and is monotonic', () => {
  expect(ease(-1)).toBe(0)
  expect(ease(2)).toBe(1)
  expect(ease(0.5)).toBeCloseTo(0.5)
})

test('explodedPosition interpolates from rest to rest+offset', () => {
  expect(explodedPosition([1, 1, 1], [2, 0, -2], 0)).toEqual([1, 1, 1])
  expect(explodedPosition([1, 1, 1], [2, 0, -2], 1)).toEqual([3, 1, -1])
})

test('approach converges without overshoot', () => {
  let v = 0
  for (let i = 0; i < 200; i++) v = approach(v, 1, 1 / 60)
  expect(v).toBeGreaterThan(0.99)
  expect(v).toBeLessThanOrEqual(1)
})
