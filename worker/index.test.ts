import { describe, expect, it, vi } from 'vitest'
import worker from './index'

vi.mock('../functions/api/opensky.js', () => ({ onRequestGet: () => new Response('opensky') }))

const call = (path: string, method = 'GET') =>
  worker.fetch(new Request('https://example.workers.dev' + path, { method }), {}, { waitUntil: () => {} })

describe('worker routing', () => {
  it('sends each /api path to its handler', async () => {
    expect(await (await call('/api/opensky')).text()).toBe('opensky')
    expect((await call('/api/webcams')).status).toBe(403)
    expect((await call('/api/live-token', 'POST')).status).toBe(403)
  })
  it('refuses wrong methods and unknown paths', async () => {
    expect((await call('/api/live-token')).status).toBe(405)
    expect((await call('/api/opensky', 'POST')).headers.get('Allow')).toBe('GET')
    expect((await call('/api/nope')).status).toBe(404)
  })
})
