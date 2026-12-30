import { describe, expect, it, vi, afterEach } from 'vitest'
import { buildTokenBody, DEFAULT_MODEL, onRequestPost, originAllowed, SYSTEM_PROMPT } from '../../functions/api/live-token'

const req = (origin?: string) =>
  new Request('https://hololab-earth-watch.pages.dev/api/live-token', { method: 'POST', headers: origin ? { Origin: origin } : {} })

afterEach(() => vi.unstubAllGlobals())

describe('/api/live-token', () => {
  it('returns 503 when the key is missing', async () => {
    const res = await onRequestPost({ request: req('https://hololab-earth-watch.pages.dev'), env: {} })
    expect(res.status).toBe(503)
  })
  it('returns 403 for a foreign or missing origin, before checking the key', async () => {
    expect((await onRequestPost({ request: req('https://evil.example'), env: { GEMINI_API_KEY: 'k' } })).status).toBe(403)
    expect((await onRequestPost({ request: req(), env: { GEMINI_API_KEY: 'k' } })).status).toBe(403)
    expect(originAllowed(req('https://hololab-earth-watch.pages.dev'))).toBe(true)
  })
  it('locks model, voice, prompt and uses in the body', () => {
    const { body, voice } = buildTokenBody({ GEMINI_LIVE_VOICE: 'Kore' }, Date.parse('2026-01-01T00:00:00Z'))
    expect(voice).toBe('Kore')
    expect(body.uses).toBe(1)
    expect(body.newSessionExpireTime).toBe('2026-01-01T00:01:00.000Z')
    expect(body.expireTime).toBe('2026-01-01T00:10:00.000Z')
    expect(body.bidiGenerateContentSetup.model).toBe(`models/${DEFAULT_MODEL}`)
    expect(body.bidiGenerateContentSetup.systemInstruction.parts[0].text).toBe(SYSTEM_PROMPT)
    expect(buildTokenBody({ GEMINI_LIVE_VOICE: 'nonsense' }).voice).toBe('Puck')
  })
  it('mints a token and never returns the key', async () => {
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify({ name: 'auth_tokens/abc' }), { status: 200 }))
    vi.stubGlobal('fetch', f)
    const res = await onRequestPost({ request: req('https://hololab-earth-watch.pages.dev'), env: { GEMINI_API_KEY: 'SECRET' } })
    expect(res.status).toBe(200)
    const text = await res.text()
    expect(text).toContain('auth_tokens/abc')
    expect(text).not.toContain('SECRET')
    expect(String(f.mock.calls[0][0])).toContain('/auth_tokens')
  })
})
