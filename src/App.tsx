import { Inspector } from './inspector/Inspector'
import { satelliteParts } from './models/satelliteParts'

export function App() {
  return <Inspector title="SATELLITE INSPECTOR" parts={satelliteParts} />
}
