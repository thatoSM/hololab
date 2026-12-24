import { afterEach, describe, expect, it, vi } from 'vitest'
import { CITIES, CITY_DIST, isLive, MIN_DIST, parseWebcams, viewBox, viewQuery, webcamLabel } from './data'
import { onRequestGet, sameSite, upstreamUrl } from '../../../functions/api/webcams'

// Hand-made from the schema in Windy's docs; not a recorded reply.
const raw = (over: Record<string, unknown> = {}) => ({
  webcamId: 7,
  title: 'Test cam',
  status: 'active',
  lastUpdatedOn: '2026-12-24T12:00:00.000Z',
  images: { current: { thumbnail: 'https://images.example/t.jpg' } },
  location: { latitude: 51.5, longitude: -0.1, city: 'London' },
  player: { live: 'https://webcams.windy.com/live', day: 'https://webcams.windy.com/day' },
  urls: { detail: 'https://webcams.windy.com/webcams/7' },
  ...over,
})
const NOW = Date.parse('2026-12-24T12:05:00.000Z')

describe('webcam data', () => {
  it('parses cluster, list and single replies, and skips inactive cameras', () => {
    expect(parseWebcams([raw({ clusterSize: 12 })])[0].clusterSize).toBe(12)
    expect(parseWebcams({ total: 2, webcams: [raw(), raw({ status: 'inactive' })] })).toHaveLength(1)
    expect(parseWebcams(raw())[0]).toMatchObject({ id: 7, clusterSize: 1, city: 'London' })
    expect(() => parseWebcams({ message: 'nope' })).toThrow()
  })
  it('drops non-https links', () => {
    const [c] = parseWebcams([raw({ player: { live: 'javascript:alert(1)' }, urls: { detail: 'http://x' } })])
    expect(c.livePlayer).toBeNull()
    expect(c.page).toBe('https://www.windy.com/webcams/7')
  })
  it('says live only with a live player and a recent image', () => {
    const [c] = parseWebcams([raw()])
    expect(webcamLabel(c, NOW)).toBe('live')
    expect(webcamLabel(c, NOW + 30 * 60_000)).toBe('last updated 35 min ago')
    expect(isLive({ ...c, livePlayer: null }, NOW)).toBe(false)
    expect(webcamLabel({ ...c, updatedAt: null }, NOW)).toBe('last update unknown')
  })
})

describe('view box', () => {
  it('is null when zoomed out', () => {
    expect(viewBox(0, 0, 3.4, 40, 1.8)).toBeNull()
  })
  it('gives a box the proxy accepts at every city, height and screen shape', () => {
    for (const c of CITIES)
      for (const d of [MIN_DIST, CITY_DIST, 1.12, 1.45])
        for (const aspect of [0.5, 1, 1.8, 3]) {
          const v = viewBox(c.lat, c.lon, d, 40, aspect)!
          expect(v.north).toBeGreaterThan(c.lat)
          expect(v.south).toBeLessThan(c.lat)
          expect(upstreamUrl(new URLSearchParams(viewQuery(v)))).not.toBeNull()
        }
  })
  it('stays valid next to the date line', () => {
    const v = viewBox(0, 179.99, 1.03, 40, 1.8)!
    expect(v.east).toBe(180)
    expect(upstreamUrl(new URLSearchParams(viewQuery(v)))).not.toBeNull()
  })
})

describe('/api/webcams', () => {
  afterEach(() => vi.unstubAllGlobals())
  const get = (query: string, headers: Record<string, string> = { 'Sec-Fetch-Site': 'same-origin' }, key: string | undefined = 'k') =>
    onRequestGet({ request: new Request(`https://site.test/api/webcams?${query}`, { headers }), env: { WINDY_WEBCAMS_KEY: key } })

  it('refuses other sites, a missing key and bad input', async () => {
    expect((await get('id=1', {})).status).toBe(403)
    expect((await get('id=1', { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403)
    expect((await get('id=1', undefined, '')).status).toBe(503)
    expect((await get('id=1/../x')).status).toBe(400)
    expect((await get('north=90&east=180&south=-90&west=-180&zoom=4')).status).toBe(400)
    expect(sameSite(new Request('https://site.test/x', { headers: { Referer: 'https://site.test/' } }))).toBe(true)
  })
  it('sends the key upstream in a header and never returns it', async () => {
    const f = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response('[]'))
    vi.stubGlobal('fetch', f)
    const res = await get('north=51.6&east=0&south=51.4&west=-0.3&zoom=9', undefined, 'secret-key')
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(f.mock.calls[0][0]).toContain('/map/clusters?northLat=51.6')
    expect(f.mock.calls[0][0]).not.toContain('secret-key')
    expect(f.mock.calls[0][1].headers).toEqual({ 'x-windy-api-key': 'secret-key' })
    expect(await res.text()).not.toContain('secret-key')
  })
  it('lists every camera when zoomed right in', () => {
    expect(upstreamUrl(new URLSearchParams('north=51.51&east=0&south=51.5&west=-0.02&zoom=12'))).toContain('/webcams?bbox=51.51,0,51.5,-0.02&limit=50')
  })
})
