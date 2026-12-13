import type { Flight } from './opensky'
import { SA_BBOX } from './opensky'

export const CELL_DEG = 2

export interface Cell {
  lat: number
  lon: number
}

const key = (c: Cell) => `${c.lat}|${c.lon}`
const cellOf = (lat: number, lon: number): Cell => ({ lat: Math.floor(lat / CELL_DEG) * CELL_DEG, lon: Math.floor(lon / CELL_DEG) * CELL_DEG })

/** Adds the cell of every reported position to `seen` (mutates). Returns the number of new cells. */
export function accumulateCoverage(seen: Set<string>, flights: Flight[]): number {
  const before = seen.size
  for (const f of flights) seen.add(key(cellOf(f.lat, f.lon)))
  return seen.size - before
}

/**
 * Cells inside the query box in which no aircraft has been reported yet.
 * IMPORTANT: this cannot tell "no receiver coverage" from "no aircraft". It only shows where we have no evidence.
 */
export function gapCells(seen: Set<string>, bbox = SA_BBOX): Cell[] {
  const out: Cell[] = []
  for (let lat = Math.floor(bbox.lamin / CELL_DEG) * CELL_DEG; lat < bbox.lamax; lat += CELL_DEG) {
    for (let lon = Math.floor(bbox.lomin / CELL_DEG) * CELL_DEG; lon < bbox.lomax; lon += CELL_DEG) {
      if (!seen.has(key({ lat, lon }))) out.push({ lat, lon })
    }
  }
  return out
}
