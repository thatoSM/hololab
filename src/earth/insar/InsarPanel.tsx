import { OBSERVER } from '../geo'
import { formatAge, ageMs } from '../freshness'
import { valueAt } from './grid'
import type { InsarData } from './data'

export function InsarPanel({ data, now, offline }: { data: InsarData; now: number; offline: boolean }) {
  const { file, values } = data
  const here = valueAt(file, values, OBSERVER.lat, OBSERVER.lon)
  const age = formatAge(ageMs(Date.parse(file.secondaryDate), now))
  return (
    <details className="acccheck" open>
      <summary>Ground movement · {file.name}</summary>
      <div className="hint">
        <b className="warn">HISTORICAL · {file.primaryDate} to {file.secondaryDate} ({age}). Not current.</b> One Sentinel-1 interferogram, not a time series: it shows
        movement along the satellite line of sight in that window only, relative to the area median. Blue = toward satellite, red = away; about ±{file.errorMm} mm
        error (rule of thumb, not measured). Transparent = no coherent signal (vegetation, water, built-up change).
      </div>
      <div className="hint">
        At {OBSERVER.name}: {here == null ? 'no coherent signal' : `${here > 0 ? '+' : ''}${here} mm (±${file.errorMm})`}
        {data.fromCache || offline ? ' · offline copy' : ''}
      </div>
      <div className="hint" style={{ background: 'linear-gradient(90deg,#ff3c28,#ebebff,#1e8cff)', color: '#001', padding: '0 4px', display: 'flex', justifyContent: 'space-between' }}>
        <span>-25 mm</span>
        <span>0</span>
        <span>+25 mm</span>
      </div>
    </details>
  )
}
