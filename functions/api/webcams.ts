// Cloudflare Pages Function: GET /api/webcams
// Server-side proxy for the Windy Webcams API v3, so WINDY_WEBCAMS_KEY never reaches the browser
// (Windy's terms forbid publishing the key). WINDY_WEBCAMS_KEY is a Cloudflare Pages SECRET.
// It is deliberately narrow: an area in view or one camera by id, nothing else, and only for this site,
// because the terms also forbid giving third parties access to the API.
// Nothing is stored: image URLs carry short-lived tokens and are passed straight through.
// Docs: https://api.windy.com/webcams/docs  Terms: https://account.windy.com/agreements/windy-api-webcams-terms-of-use

export interface Env {
  WINDY_WEBCAMS_KEY?: string
}

const API = 'https://api.windy.com/webcams/api/v3'
const INCLUDE = 'images,location,player,urls'
/** From this map zoom on, list every camera in the box (up to 50) instead of Windy's thinned-out map set. */
export const LIST_FROM_ZOOM = 11

const json = (body: unknown, status: number, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra } })

/** Browsers send Sec-Fetch-Site (or a Referer) on same-origin GETs; anything else is refused. */
export function sameSite(request: Request): boolean {
  const site = request.headers.get('Sec-Fetch-Site')
  if (site) return site === 'same-origin'
  const from = request.headers.get('Origin') ?? request.headers.get('Referer')
  if (!from) return false
  try {
    return new URL(from).host === new URL(request.url).host
  } catch {
    return false
  }
}

/** Builds the one allowed upstream URL, or null when the query is invalid. */
export function upstreamUrl(q: URLSearchParams): string | null {
  const id = q.get('id')
  if (id != null) return /^\d{1,15}$/.test(id) ? `${API}/webcams/${id}?include=${INCLUDE}` : null
  const [n, e, s, w, z] = ['north', 'east', 'south', 'west', 'zoom'].map((k) => (q.get(k) ? Number(q.get(k)) : NaN))
  if (![n, e, s, w].every(Number.isFinite) || !Number.isInteger(z) || z < 4 || z > 18) return null
  if (n > 90 || s < -90 || e > 180 || w < -180 || n <= s || e <= w) return null
  // Windy limits the box per zoom level: 22.5 x 45 degrees at zoom 4, halving each level.
  const k = 2 ** (z - 4)
  if (n - s > 22.5 / k + 0.002 || e - w > 45 / k + 0.002) return null
  if (z >= LIST_FROM_ZOOM) return `${API}/webcams?bbox=${n},${e},${s},${w}&limit=50&include=${INCLUDE}`
  return `${API}/map/clusters?northLat=${n}&southLat=${s}&eastLon=${e}&westLon=${w}&zoom=${z}&include=${INCLUDE}`
}

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context
  if (!sameSite(request)) return json({ error: 'forbidden' }, 403)
  if (!env.WINDY_WEBCAMS_KEY) return json({ error: 'not configured' }, 503)
  const url = upstreamUrl(new URL(request.url).searchParams)
  if (!url) return json({ error: 'bad request' }, 400)
  let upstream: Response
  try {
    upstream = await fetch(url, { headers: { 'x-windy-api-key': env.WINDY_WEBCAMS_KEY } })
  } catch {
    return json({ error: 'upstream unreachable' }, 502)
  }
  if (!upstream.ok) {
    // Upstream text is not forwarded: it could echo request details.
    return json({ error: upstream.status === 429 ? 'quota' : `upstream ${upstream.status}` }, upstream.status === 429 ? 429 : 502)
  }
  try {
    return json(await upstream.json(), 200)
  } catch {
    return json({ error: 'bad upstream response' }, 502)
  }
}
