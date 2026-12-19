import { describe, expect, it } from 'vitest'
import { isNetworkError, isOffline, OFFLINE_MESSAGE } from './offline'

describe('offline helpers', () => {
  it('detects offline from navigator.onLine', () => {
    expect(isOffline({ onLine: false })).toBe(true)
    expect(isOffline({ onLine: true })).toBe(false)
    expect(isOffline(undefined)).toBe(false)
  })
  it('treats TypeError (failed fetch) as a network error', () => {
    expect(isNetworkError(new TypeError('Failed to fetch'))).toBe(true)
    expect(isNetworkError(new Error('The guide is not set up on this site yet.'))).toBe(false)
  })
  it('message says offline', () => {
    expect(OFFLINE_MESSAGE.toLowerCase()).toContain('offline')
  })
})
