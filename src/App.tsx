import { useState } from 'react'
import { Inspector } from './inspector/Inspector'
import { satelliteParts } from './models/satelliteParts'
import { EarthWatch } from './earth/EarthWatch'

type Tab = 'earth' | 'inspector'

export function App() {
  const [tab, setTab] = useState<Tab>('earth')
  return (
    <div className="app">
      <nav className="tabs">
        <button className={tab === 'earth' ? 'active' : ''} onClick={() => setTab('earth')}>EARTH WATCH</button>
        <button className={tab === 'inspector' ? 'active' : ''} onClick={() => setTab('inspector')}>SATELLITE INSPECTOR</button>
      </nav>
      {tab === 'earth' ? <EarthWatch /> : <Inspector title="SATELLITE INSPECTOR" parts={satelliteParts} />}
    </div>
  )
}
