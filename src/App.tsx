import { useState } from 'react'
import { Inspector } from './inspector/Inspector'
import { satelliteParts } from './models/satelliteParts'
import { EarthWatch } from './earth/EarthWatch'
import { Credits } from './earth/ui/Credits'
import { KiwiPanel } from './kiwi/KiwiPanel'
import { ErrorBoundary } from './ErrorBoundary'
import { GuidePanel } from './guide/GuidePanel'

type Tab = 'earth' | 'inspector'

export function App() {
  const [tab, setTab] = useState<Tab>('earth')
  return (
    <div className="app">
      <nav className="tabs">
        <button className={tab === 'earth' ? 'active' : ''} onClick={() => setTab('earth')}>EARTH WATCH</button>
        <button className={tab === 'inspector' ? 'active' : ''} onClick={() => setTab('inspector')}>SATELLITE INSPECTOR</button>
        <KiwiPanel />
        <Credits />
      </nav>
      <ErrorBoundary><GuidePanel /></ErrorBoundary>
      <ErrorBoundary key={tab}>{tab === 'earth' ? <EarthWatch /> : <Inspector title="SATELLITE INSPECTOR" parts={satelliteParts} />}</ErrorBoundary>
    </div>
  )
}
