import { describe, expect, it } from 'vitest'
import { cacheInfo, offlineBadge } from './offline'

const h = (o: Record<string, string>) => ({ headers: { get: (k: string) => o[k.toLowerCase()] ?? null } })

describe('cacheInfo', () => {
  it('reads the service-worker stamps', () => {
    expect(cacheInfo(h({ 'x-hl-from-cache': '1', 'x-hl-cached-at': '1700000000000' }))).toEqual({ fromCache: true, cachedAt: 1700000000000 })
  })
  it('is empty for network replies', () => {
    expect(cacheInfo(h({}))).toEqual({ fromCache: false, cachedAt: null })
  })
  it('ignores junk timestamps', () => {
    expect(cacheInfo(h({ 'x-hl-cached-at': 'abc' })).cachedAt).toBeNull()
  })
})

describe('offlineBadge', () => {
  const now = Date.parse('2026-12-19T12:00:00Z')
  it('is hidden when online and live', () => {
    expect(offlineBadge(true, false, [now], now)).toBeNull()
  })
  it('says offline with the oldest data time', () => {
    const t = offlineBadge(false, false, [now - 60_000, now - 3_600_000, null], now)
    expect(t).toMatch(/^offline, data from \d/)
    expect(t).toBe(offlineBadge(false, false, [now - 3_600_000], now))
  })
  it('says so when there is nothing cached', () => {
    expect(offlineBadge(false, false, [null], now)).toBe('offline, no cached data yet')
  })
  it('flags cache use while the browser thinks it is online', () => {
    expect(offlineBadge(true, true, [now - 1000], now)).toMatch(/^feed unreachable, using cache, data from/)
  })
})
