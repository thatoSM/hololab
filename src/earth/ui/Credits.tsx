import { useState } from 'react'

const items: [string, string, string][] = [
  ['Satellite element sets', 'CelesTrak (celestrak.org), cached by a scheduled job', 'https://celestrak.org'],
  ['Flights', 'The OpenSky Network, crowd-sourced ADS-B (opensky-network.org)', 'https://opensky-network.org'],
  ['Earthquakes', 'U.S. Geological Survey earthquake feeds', 'https://earthquake.usgs.gov'],
  ['ISS live position (accuracy check)', 'Where the ISS at (wheretheiss.at)', 'https://wheretheiss.at'],
  ['Earth textures', 'NASA Visible Earth imagery, as distributed in the three.js examples', 'https://github.com/mrdoob/three.js'],
  ['Software', 'three.js, react-three-fiber, drei, satellite.js (all MIT)', 'https://github.com/thatoSM/hololab'],
]

/** Source credits. Check each provider's own terms before reusing their data elsewhere. */
export function Credits() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open}>CREDITS</button>
      {open && (
        <div className="hud credits" role="dialog" aria-label="Data sources and credits">
          <h3>DATA SOURCES</h3>
          <ul>
            {items.map(([what, who, href]) => (
              <li key={what}>
                <b>{what}</b>: <a href={href} target="_blank" rel="noreferrer">{who}</a>
              </li>
            ))}
          </ul>
          <p className="hint">Positions are predictions or reports with the age and estimated error shown in each object panel. Not for navigation or safety decisions.</p>
          <button className="btn" onClick={() => setOpen(false)}>CLOSE</button>
        </div>
      )}
    </>
  )
}
