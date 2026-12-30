import { useState } from 'react'
import { Inspector } from './inspector/Inspector'
import { satelliteParts } from './models/satelliteParts'
import { EarthWatch } from './earth/EarthWatch'
import { Credits } from './earth/ui/Credits'
import { ErrorBoundary } from './ErrorBoundary'

type Tab = 'earth' | 'inspector'

export function App() {
  const [tab, setTab] = useState<Tab>('earth')
  return (
    <div className="app">
      <nav className="tabs">
        <button className={tab === 'earth' ? 'active' : ''} onClick={() => setTab('earth')}>Earth Watch</button>
        <button className={tab === 'inspector' ? 'active' : ''} onClick={() => setTab('inspector')}>Satellite inspector</button>
        <Credits />
      </nav>
      <main className="main">
      <ErrorBoundary key={tab}>
        {tab === 'earth' ? <EarthWatch /> : <Inspector title="Satellite inspector" parts={satelliteParts} />}
      </ErrorBoundary>
      </main>
    </div>
  )
}
