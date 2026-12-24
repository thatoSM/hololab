import { useCallback, useEffect, useState } from 'react'
import type { Status } from '../hooks'
import { fetchArea, fetchOne, REFRESH_MS, viewQuery, type View, type Webcam } from './data'

export interface WebcamFeed {
  data: Webcam[]
  fetchedAt: number | null
  status: Status
  error: string | null
  /** Fetches a new image link for one camera (the old token expired). */
  renew: (id: number) => void
}

const NONE: Webcam[] = []

/** Cameras for the box in view: refetched when the view changes and before the image tokens expire. */
export function useWebcams(enabled: boolean, view: View | null): WebcamFeed {
  const [feed, setFeed] = useState<Omit<WebcamFeed, 'renew'>>({ data: NONE, fetchedAt: null, status: 'off', error: null })
  const query = enabled && view ? viewQuery(view) : null

  useEffect(() => {
    if (!query || !view) {
      setFeed({ data: NONE, fetchedAt: null, status: enabled ? 'ok' : 'off', error: null })
      return
    }
    const ctrl = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    const run = async () => {
      if (document.hidden) {
        timer = setTimeout(run, 15_000)
        return
      }
      setFeed((f) => ({ ...f, status: 'loading' }))
      try {
        const data = await fetchArea(view, ctrl.signal)
        setFeed({ data, fetchedAt: Date.now(), status: 'ok', error: null })
      } catch (e) {
        if (ctrl.signal.aborted) return
        setFeed({ data: NONE, fetchedAt: null, status: 'error', error: (e as Error).message })
      }
      timer = setTimeout(run, REFRESH_MS)
    }
    // Wait for the camera to settle before asking.
    timer = setTimeout(run, 600)
    return () => {
      ctrl.abort()
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `query` is the identity of `view`
  }, [query, enabled])

  const renew = useCallback((id: number) => {
    fetchOne(id)
      .then((fresh) => {
        if (fresh) setFeed((f) => ({ ...f, data: f.data.map((c) => (c.id === id ? { ...fresh, clusterSize: c.clusterSize } : c)) }))
      })
      .catch(() => undefined)
  }, [])

  return { ...feed, renew }
}
