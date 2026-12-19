/**
 * Curated, hand-checked pointers to public KiwiSDR receivers near South Africa.
 *
 * HoloLab never fetches, scrapes or embeds KiwiSDR data. Each receiver is run by a
 * volunteer who sets their own limits, so we only offer links that open in the
 * user's own browser tab. The list is a static snapshot: receivers move, go offline
 * and change ports, so `checked` says when it was last looked at by a person.
 */
export interface KiwiLink {
  name: string
  url: string
  lat: number
  lon: number
  note: string
  /** Date a human last confirmed the entry (YYYY-MM-DD). */
  checked: string
}

export interface KiwiDirectory {
  name: string
  url: string
  note: string
}

export const KIWI_RECEIVERS: KiwiLink[] = [
  {
    name: 'Eden Glen, Johannesburg',
    url: 'http://jnb.twrmon.net:8073/',
    lat: -26.13,
    lon: 28.2,
    note: 'MF and HF. Listed by third-party map sites; not verified live.',
    checked: '2026-12-19',
  },
]

/** Where to find the current, live list. Opening these is the user's own browsing. */
export const KIWI_DIRECTORIES: KiwiDirectory[] = [
  { name: 'KiwiSDR public list', url: 'http://kiwisdr.com/public/', note: 'Official list with a map. Often slow or down.' },
  { name: 'Receiverbook', url: 'https://www.receiverbook.de/?type=kiwisdr', note: 'Community directory of KiwiSDR, WebSDR and OpenWebRX.' },
  { name: 'Wideband receiver map', url: 'http://rx.linkfanel.net/', note: 'Map of wideband receivers; filter to Africa.' },
]

const R_KM = 6371

/** Great-circle distance in km (haversine). */
export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180
  const dLat = (bLat - aLat) * rad
  const dLon = (bLon - aLon) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Receivers sorted nearest first, each with its distance from the given point. */
export function nearest(list: KiwiLink[], lat: number, lon: number): (KiwiLink & { km: number })[] {
  return list.map((r) => ({ ...r, km: distanceKm(lat, lon, r.lat, r.lon) })).sort((a, b) => a.km - b.km)
}
