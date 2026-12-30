import { lazy, Suspense, useState } from 'react'
import { Inspector } from './inspector/Inspector'
import { satelliteParts } from './models/satelliteParts'
import { EarthWatch } from './earth/EarthWatch'
import { Credits } from './earth/ui/Credits'
import { KiwiPanel } from './kiwi/KiwiPanel'
import { ErrorBoundary } from './ErrorBoundary'
import { GuidePanel } from './guide/GuidePanel'
import { MagnifyLab } from './magnify/MagnifyLab'

const SplatViewer = lazy(() => import('./splat/SplatViewer'))

type Tab = 'earth' | 'inspector' | 'splat' | 'magnify'

export function App() {
  const [tab, setTab] = useState<Tab>('earth')
  return (
    <div className="app">
      <nav className="tabs">
        <button className={tab === 'earth' ? 'active' : ''} onClick={() => setTab('earth')}>Earth Watch</button>
        <button className={tab === 'inspector' ? 'active' : ''} onClick={() => setTab('inspector')}>Satellite inspector</button>
        <button className={tab === 'magnify' ? 'active' : ''} onClick={() => setTab('magnify')}>Motion lab</button>
        <KiwiPanel />
        <button className={tab === 'splat' ? 'active' : ''} onClick={() => setTab('splat')}>Splat viewer</button>
        <Credits />
      </nav>
      <ErrorBoundary><GuidePanel /></ErrorBoundary>
      <main className="main">
      <ErrorBoundary key={tab}>
        {tab === 'earth' ? <EarthWatch />
          : tab === 'splat' ? <Suspense fallback={null}><SplatViewer /></Suspense>
          : tab === 'magnify' ? <MagnifyLab />
          : <Inspector title="Satellite inspector" parts={satelliteParts} />}
      </ErrorBoundary>
      </main>
    </div>
  )
}
