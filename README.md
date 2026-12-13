# HoloLab

Immersive 3D learning platform (web). Current focus: **Earth Watch**, a live 3D globe with satellites, flights and earthquakes, plus the exploded-view satellite inspector.

## Stack
Node 22, Vite 8, React 19, three.js, react-three-fiber v9 (needs React 19), drei, TypeScript.

## Develop
```
npm ci
npm run dev        # local dev server
npm run lint && npm run typecheck && npm test && npm run build
```

## Deploy (Cloudflare Pages, free)
1. Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git > pick this repo.
2. Build command `npm run build`, output directory `dist`, env var `NODE_VERSION=22`.

## Earth Watch data sources (all free, no keys)
| Layer | Source | How we use it |
|---|---|---|
| Satellites | CelesTrak GP (OMM JSON) | A scheduled GitHub Action (`.github/workflows/celestrak-cache.yml`, every 3 h) fetches each group once and publishes compact JSON to the `data` branch. The browser reads that cache and propagates with SGP4 (satellite.js). The browser never calls CelesTrak. Run the workflow manually once (Actions tab > CelesTrak cache > Run workflow) to create the `data` branch. |
| Flights | OpenSky Network, anonymous | Southern Africa bounding box, polled at most every 5 min through a shared edge cache (`functions/api/opensky.js`) so all visitors share one request. 429 responses are honoured. |
| Earthquakes | USGS M2.5+ past-day GeoJSON | Polled every 5 min. |
| Textures | three.js examples (`earth_atmos_2048`, `earth_lights_2048`) | Static files in `public/textures`. |

Notes on what was *not* verified: the session that built this could not reach celestrak.org or opensky-network.org, so the response shapes were coded from their documentation and tested on hand-made fixtures, not live data. The South African satellite group uses CelesTrak name searches (ZACUBE, SUMBANDILA, MDASAT, NSIGHT, TSHEPISO, SUNSAT) that are unconfirmed; check the first cache run for what it returns. Error estimates shown in the HUD are rule-of-thumb models labelled as such, until the accuracy check below records measurements.

## Accuracy log
Run `NODE_USE_ENV_PROXY=1 node scripts/accuracy-check.mjs` (the env var only matters behind a proxy). The app also has a "Compare ISS to live" button in the layer panel.

| Date (UTC) | What was compared | Samples | Measured error | Notes |
|---|---|---|---|---|
| 2026-12-13 18:44-18:45 | SGP4 from the api.wheretheiss.at TLE (epoch age 21.8 h) vs the same API's live ISS position | 6 (a 7th and 8th timed out) | 0.002 km on every sample, as printed to 3 decimals | Same data provider for TLE and live position, so this validates our propagation and coordinate maths, NOT TLE accuracy against independent truth. |

The HUD's per-object "estimated error" figures (satellites 1 km + 2 km/day from epoch, flights 50 m + 10% of dead-reckoned distance, quakes 5 km) are assumptions, not results from this table. An independent check (for example against a CelesTrak element set vs a later one) is still open.
