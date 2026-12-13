// Cloudflare Pages Function: shared, cached proxy for OpenSky (free tier).
// Why: OpenSky's anonymous API has a small daily credit budget and may not send CORS headers.
// One edge-cached response per 5 minutes is shared by every visitor, so N users cost 1 request.
// Only the fixed Southern Africa bounding box is allowed, so this is not an open proxy.
const BBOX = 'lamin=-36&lomin=10&lamax=-15&lomax=40'
const TTL = 300

export async function onRequestGet(context) {
  const cache = caches.default
  const key = new Request(new URL('/api/opensky?' + BBOX, context.request.url).toString())
  const hit = await cache.match(key)
  if (hit) return hit
  const upstream = await fetch('https://opensky-network.org/api/states/all?' + BBOX, {
    headers: { 'User-Agent': 'HoloLab/1.0 (+https://github.com/thatoSM/hololab)' },
  })
  const headers = new Headers({ 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' })
  for (const h of ['X-Rate-Limit-Remaining', 'X-Rate-Limit-Retry-After-Seconds']) {
    const v = upstream.headers.get(h)
    if (v) headers.set(h, v)
  }
  if (!upstream.ok) {
    headers.set('Cache-Control', 'public, max-age=60')
    return new Response(await upstream.text(), { status: upstream.status, headers })
  }
  headers.set('Cache-Control', `public, max-age=${TTL}`)
  const res = new Response(await upstream.text(), { status: 200, headers })
  context.waitUntil(cache.put(key, res.clone()))
  return res
}
