import { useEffect, useState } from 'react'
import { STORED_CLOUD_DATE } from './clouds'

/** NASA GIBS (free, no key): one day of daytime passes by the NOAA-20 VIIRS camera, whole Earth. */
export function gibsUrl(day: string): string {
  const q = new URLSearchParams({ SERVICE: 'WMS', REQUEST: 'GetMap', VERSION: '1.1.1', SRS: 'EPSG:4326', BBOX: '-180,-90,180,90', WIDTH: '4096', HEIGHT: '2048', FORMAT: 'image/jpeg', LAYERS: 'VIIRS_NOAA20_CorrectedReflectance_TrueColor', TIME: day })
  return `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${q}`
}

const DAY_MS = 24 * 3600_000
/** Yesterday first: today's picture is still being filled in. */
export function candidateDays(nowMs: number, n = 3): string[] {
  return Array.from({ length: n }, (_, i) => new Date(nowMs - (i + 1) * DAY_MS).toISOString().slice(0, 10))
}

const shortDate = (day: string) => new Intl.DateTimeFormat('en-ZA', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(day))

export function cloudLabel(on: boolean, day: string | null): string {
  if (!on) return 'Clouds off'
  return day ? `Clouds: ${shortDate(day)} (NASA satellite)` : `Clouds: stored picture from ${shortDate(STORED_CLOUD_DATE)}, not current`
}

/** A day with no data comes back black: check a line along the equator. */
function mostlyFilled(img: HTMLImageElement): boolean {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 1
  const ctx = c.getContext('2d')
  if (!ctx) return false
  ctx.drawImage(img, 0, img.height / 2, img.width, 1, 0, 0, 256, 1)
  const px = ctx.getImageData(0, 0, 256, 1).data
  let lit = 0
  for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 24) lit++
  return lit > 230
}

export interface Clouds {
  image: HTMLImageElement | null
  /** Plain words saying how old the clouds are. */
  label: string
}

export function useClouds(on: boolean): Clouds {
  const [got, setGot] = useState<{ image: HTMLImageElement; day: string } | null>(null)
  useEffect(() => {
    if (!on || got) return
    let alive = true
    void (async () => {
      for (const day of candidateDays(Date.now())) {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.src = gibsUrl(day)
        try {
          await img.decode()
        } catch {
          continue
        }
        if (!alive) return
        if (mostlyFilled(img)) return setGot({ image: img, day })
      }
    })()
    return () => {
      alive = false
    }
  }, [on, got])
  return { image: on ? (got?.image ?? null) : null, label: cloudLabel(on, got?.day ?? null) }
}
