// Cloudflare Pages Function: POST /api/live-token
// Mints a ONE-USE ephemeral Gemini Live token so the browser can talk to Gemini directly
// without ever seeing GEMINI_API_KEY. Model, voice and system prompt are locked into the
// token (liveConnectConstraints), so a stolen token cannot be used for anything else.
// GEMINI_API_KEY is a Cloudflare Pages SECRET. Never expose it through a VITE_ variable.

export interface Env {
  GEMINI_API_KEY?: string
  GEMINI_LIVE_MODEL?: string
  GEMINI_LIVE_VOICE?: string
  GEMINI_API_VERSION?: string
}

export const DEFAULT_MODEL = 'gemini-3.1-flash-live-preview'
export const DEFAULT_VOICE = 'Puck'
const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Aoede', 'Leda', 'Orus', 'Zephyr'])

export const SYSTEM_PROMPT = [
  "You are the HoloLab Guide, an AI guide inside HoloLab Earth Watch. You use the likeness of the site's creator, but you are an AI, not him.",
  'Never claim to be Thato or any real person. If asked, say you are an AI guide. Never share or guess personal details about anyone, including the creator.',
  'Explain what the user sees in Earth Watch: satellites (CelesTrak orbit data, SGP4 predictions, data age and estimated error), flights over Southern Africa (OpenSky), and earthquakes (USGS), plus the Satellite Inspector.',
  'Answer in 2 to 4 short spoken sentences, in plain friendly language. Say you do not know when you do not.',
  'Politely decline off-topic requests and political topics, and steer back to space, aircraft, earthquakes and how HoloLab works.',
].join(' ')

const json = (body: unknown, status: number, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra } })

/** True only when the request's Origin host equals the site's own host. Missing Origin is rejected. */
export function originAllowed(request: Request): boolean {
  const origin = request.headers.get('Origin')
  if (!origin) return false
  try {
    return new URL(origin).host === new URL(request.url).host
  } catch {
    return false
  }
}

export function buildTokenBody(env: Env, now = Date.now()) {
  const model = (env.GEMINI_LIVE_MODEL || DEFAULT_MODEL).replace(/^models\//, '')
  const voice = ALLOWED_VOICES.has(env.GEMINI_LIVE_VOICE ?? '') ? (env.GEMINI_LIVE_VOICE as string) : DEFAULT_VOICE
  return {
    model,
    voice,
    body: {
      uses: 1,
      expireTime: new Date(now + 10 * 60_000).toISOString(),
      newSessionExpireTime: new Date(now + 60_000).toISOString(),
      bidiGenerateContentSetup: {
        model: `models/${model}`,
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
        },
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        outputAudioTranscription: {},
      },
    },
  }
}

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context
  if (!originAllowed(request)) return json({ error: 'forbidden origin' }, 403)
  if (!env.GEMINI_API_KEY) return json({ error: 'guide not configured' }, 503)
  const { model, body } = buildTokenBody(env)
  const version = env.GEMINI_API_VERSION || 'v1beta'
  let upstream: Response
  try {
    upstream = await fetch(`https://generativelanguage.googleapis.com/${version}/auth_tokens`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify(body),
    })
  } catch {
    return json({ error: 'upstream unreachable' }, 502)
  }
  if (!upstream.ok) {
    // Do not forward upstream text: it could echo request details. 429 is passed on so the UI can say "quota".
    return json({ error: upstream.status === 429 ? 'quota' : 'upstream error' }, upstream.status === 429 ? 429 : 502)
  }
  const data = (await upstream.json()) as { name?: string }
  if (!data.name) return json({ error: 'bad upstream response' }, 502)
  return json({ token: data.name, model, version }, 200)
}

export function onRequest(): Response {
  return json({ error: 'method not allowed' }, 405, { Allow: 'POST' })
}
