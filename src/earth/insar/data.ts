import { parseInsar, type InsarFile } from './grid'

export const INSAR_URL = `${import.meta.env.BASE_URL}insar/vaal.json`
const CACHE_KEY = 'hololab.insar.vaal.v1'

export interface InsarData {
  file: InsarFile
  values: Int16Array
  /** True when the network copy failed and the last stored copy was used. */
  fromCache: boolean
}

/** The file ships with the app (public/insar), so the network copy is the app's own origin. The browser copy is a second fallback for offline use. */
export async function fetchInsar(signal?: AbortSignal): Promise<InsarData> {
  try {
    const res = await fetch(INSAR_URL, { signal })
    if (!res.ok) throw new Error(`InSAR file: HTTP ${res.status}`)
    const text = await res.text()
    const parsed = parseInsar(JSON.parse(text))
    try {
      localStorage.setItem(CACHE_KEY, text)
    } catch {
      /* storage full or blocked: the service worker / HTTP cache still applies */
    }
    return { ...parsed, fromCache: false }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    const cached = localStorage.getItem(CACHE_KEY)
    if (cached) return { ...parseInsar(JSON.parse(cached)), fromCache: true }
    throw e
  }
}
