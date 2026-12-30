// Worker entry: routes /api/* to the handlers in functions/. Everything else is served from dist/.
import { onRequest as liveTokenOther, onRequestPost as liveToken, type Env as LiveEnv } from '../functions/api/live-token'
import { onRequestGet as opensky } from '../functions/api/opensky.js'
import { onRequestGet as webcams, type Env as WebcamEnv } from '../functions/api/webcams'

interface Ctx {
  waitUntil(promise: Promise<unknown>): void
}

const plain = (error: string, status: number, allow?: string) =>
  new Response(JSON.stringify({ error }), { status, headers: { 'Content-Type': 'application/json', ...(allow ? { Allow: allow } : {}) } })

export default {
  async fetch(request: Request, env: LiveEnv & WebcamEnv, ctx: Ctx): Promise<Response> {
    const context = { request, env, waitUntil: (p: Promise<unknown>) => ctx.waitUntil(p) }
    const path = new URL(request.url).pathname
    if (path === '/api/live-token') return request.method === 'POST' ? liveToken(context) : liveTokenOther()
    if (path !== '/api/opensky' && path !== '/api/webcams') return plain('not found', 404)
    if (request.method !== 'GET') return plain('method not allowed', 405, 'GET')
    return path === '/api/opensky' ? opensky(context) : webcams(context)
  },
}
