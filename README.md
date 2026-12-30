# HoloLab

Immersive 3D learning platform (web). Current focus: **Earth Watch**, a live 3D globe with satellites, flights and earthquakes, plus the exploded-view satellite inspector.

**Launching it for real? Follow [LAUNCH.md](LAUNCH.md).** Future idea (not built): [Earth Watch SA backlog](docs/BACKLOG-earth-watch-sa.md).

## Stack
Node 22, Vite 8, React 19, three.js, react-three-fiber v9 (needs React 19), drei, TypeScript.

## Develop
```
npm ci
npm run dev        # local dev server
npm run lint && npm run typecheck && npm test && npm run build
```

## Deploy (Cloudflare Workers, free)
1. Cloudflare dashboard > Workers & Pages > Create application > From Git repository > Continue with GitHub > thatoSM/hololab.
2. Build command `npm run build`, deploy command `npx wrangler deploy`. The address ends in `.workers.dev`. Full steps: [LAUNCH.md](LAUNCH.md).

## Earth Watch data sources (all free, no keys)
| Layer | Source | How we use it |
|---|---|---|
| Satellites | CelesTrak GP (OMM JSON) | A scheduled GitHub Action (`.github/workflows/celestrak-cache.yml`, every 3 h) fetches each group once and publishes compact JSON to the `data` branch. The browser reads that cache and propagates with SGP4 (satellite.js). The browser never calls CelesTrak. Run the workflow manually once (Actions tab > CelesTrak cache > Run workflow) to create the `data` branch. |
| Flights | OpenSky Network, anonymous | Southern Africa bounding box, polled at most every 5 min through a shared edge cache (`functions/api/opensky.js`) so all visitors share one request. 429 responses are honoured. |
| Earthquakes | USGS M2.5+ past-day GeoJSON | Polled every 5 min. |
| Textures | NASA Blue Marble and Black Marble, GIBS clouds | Static files in `public/earth`, see `docs/earth-textures.md`. |

Notes on what was *not* verified: the session that built this could not reach celestrak.org or opensky-network.org, so the response shapes were coded from their documentation and tested on hand-made fixtures, not live data. The South African satellite group uses CelesTrak name searches (ZACUBE, SUMBANDILA, MDASAT, NSIGHT, TSHEPISO, SUNSAT). In the first real run CelesTrak answered HTTP 404 for a name with no match (SUMBANDILA), which aborted the whole group; 404 is now treated as an empty result. Check the next run for what it returns. Error estimates shown in the HUD are rule-of-thumb models labelled as such, until the accuracy check below records measurements.

## What passed over here?
Press the button in the layer panel and click the globe. It lists satellites that peaked above 45° at that place in the last 7 days (stations, weather, Earth-observation and South African groups; not Starlink or geostationary), calculated backwards from the current element sets, and shows a 10 km crop of each Sentinel-2 and Landsat picture with date and whole-scene cloud cover from the Microsoft Planetary Computer STAC API (free, no key). The `resource` element group appears after the next "CelesTrak cache" workflow run.

## Close approaches (conjunction screening)
The CelesTrak cache workflow also runs `scripts/screen-conjunctions.ts`: ISS/stations and South African satellites against the `active` and debris groups (cosmos-1408, fengyun-1c, iridium-33, cosmos-2251 debris), next 24 h, miss distance under 5 km. Method: altitude-band prefilter, SGP4 every 30 s, local-minimum detection, golden-section refinement of the time of closest approach (`src/earth/conjunction/screen.ts`). Results go to `data/conjunctions.json`; the app lists them in the left panel, clicking one jumps the time slider to the closest approach and marks both objects in red.

Limits, stated plainly: this is screening on mean elements. Element-set error is km-level, so a 3 km miss here can be 0 or 15 km in reality; treat results as candidates, not collision probabilities (no covariance is available from public GP data). First real run (manual, 2026-12-14, GitHub runner): CelesTrak fetch took 35 s and returned stations 17, starlink 11152, weather 75, active 16959, debris 2687 objects; screening 17 primaries against 19646 objects took 22 s. That first run produced 200 "approaches", all of them docked vehicles and station modules at 0 km (ISS, Tiangong, cargo ships), which the synthetic tests could not reveal. Pairs closing slower than 0.1 km/s are now excluded as co-moving, with tests. What the filtered output looks like on real data has not been checked yet.

**Validation against SOCRATES: not done.** CelesTrak was unreachable from the build session. `scripts/compare-socrates.mjs <socrates.csv> <conjunctions.json>` does the comparison (TCA and range differences for matched pairs) once you download a SOCRATES CSV. Please run it after the first cache job and add the result to the table below.

| Date | Matched pairs | Median TCA diff | Median range diff | Notes |
|---|---|---|---|---|
| _not yet measured_ | | | | |

## Weather-satellite ground station (Meteor-M LRPT)
See [docs/ground-station.md](docs/ground-station.md): which satellites are believed to still transmit (not confirmed live), antenna build, SatDump pipeline, pass scheduler (`scripts/schedule-passes.ts`, reuses the app's predictor) and auto-publish to a `passes` branch that the globe displays. Code and docs only: nothing has run with real hardware yet, and image placement is an approximate ribbon along the ground track.

## Southern Africa view and flight coverage
The camera starts centred over Sebokeng (button: Reset view). Flights are requested for one box only (lat -36 to -15, lon 10 to 40, dashed outline); nothing outside it is shown. OpenSky is crowd-sourced ADS-B, so there is no data where no volunteer receiver hears an aircraft (oceans, parts of the interior, low-flying aircraft). The "Flight coverage gaps" overlay shades 2-degree cells where no aircraft has been reported yet this session. It cannot distinguish empty sky from missing coverage; it only shows where we have no evidence. Cells clear as aircraft appear, so leave the layer on for a while for a fuller picture.

## Install and offline (PWA)

Production builds register `public/sw.js`. It precaches the app shell (HTML, JS, CSS, globe textures) and keeps the last good reply from each data feed (GP cache, USGS, OpenSky proxy, ISS check) in a separate cache, stamped with the time it was stored. With Wi-Fi off the app opens from the cache, satellites are propagated locally from the cached element sets, and an amber badge reads "offline, data from <time>" (the oldest feed shown, so it never overstates freshness). Open the app once online first; the cache only holds what you have loaded. Total cache size is a few MB (Starlink adds a few more once enabled).

- Install: Chrome/Edge show an "INSTALL APP" button (or the address-bar install icon). iOS Safari: Share, then Add to Home Screen.
- The service worker does not run under `npm run dev`; test with `npm run build && npm run preview`.
- Icons are generated by `node scripts/make-icons.mjs` (no dependencies).

## Performance
Satellite positions for each group are computed by SGP4 in a Web Worker (`src/earth/sat/worker.ts`) and drawn as one point-sprite draw call per group (a single draw call, not an InstancedMesh; sprites are cheaper than instanced quads for dots this small). The main thread only copies a Float32Array.

Measured: `node scripts/bench-propagate.mjs 8000` (synthetic Starlink-like orbits, 4-core cloud VM, Node 22.23) took a median **4.5 ms** and a worst of 7.0 ms per tick for 8000 satellites, i.e. about 0.5% of a 60 fps frame budget even if it ran on the main thread. **Not measured:** actual frame rate on a GTX 1660 SUPER (no GPU in the build environment). Run the in-app frame test described in [docs/frame-rate-test.md](docs/frame-rate-test.md) and report back.

Low-data mode (toggle in the layer panel; switches on automatically when the browser reports Save-Data or a 2G connection): Starlink disabled, flight polling 10 min, quakes 15 min, element refresh 60 min, pixel ratio 1, slower redraw.

## Ground movement (InSAR)
Opt-in layer from one COMET LiCSAR Sentinel-1 interferogram over the Vaal: **historical (Apr to May 2017), single pair, relative, about ±10 mm rule-of-thumb error**. EGMS does not cover South Africa. Full checks, limits and licence in [docs/insar.md](docs/insar.md).

## Public webcams
Opt-in layer from the Windy Webcams API (free tier, needs a free key stored server-side). Setup, terms and limits: [docs/webcams.md](docs/webcams.md).

## Time slider
Bottom bar, -24 h to +24 h. Satellites, the terminator and passes follow it. Flights are live-only and hidden while shifted; quakes in the past are filtered to those that had already happened. The estimated error in the HUD grows with distance from the element-set epoch.

## Accuracy log
Orbit maths: satellite.js 7.2.0 against the published SGP4 verification values (AIAA 2006-6753, WGS-72): worst position error 0.117 mm over 666 states of 33 satellites (`src/earth/sat/sgp4ver/`, checked by `npm test`). This says nothing about element-set accuracy.

Run `NODE_USE_ENV_PROXY=1 node scripts/accuracy-check.mjs` (the env var only matters behind a proxy). The app also has a "Compare ISS to live" button in the layer panel.

| Date (UTC) | What was compared | Samples | Measured error | Notes |
|---|---|---|---|---|
| 2026-12-13 18:44-18:45 | SGP4 from the api.wheretheiss.at TLE (epoch age 21.8 h) vs the same API's live ISS position | 6 (a 7th and 8th timed out) | 0.002 km on every sample, as printed to 3 decimals | Same data provider for TLE and live position, so this validates our propagation and coordinate maths, NOT TLE accuracy against independent truth. |

The HUD's per-object "estimated error" figures (satellites 1 km + 2 km/day from epoch, flights 50 m + 10% of dead-reckoned distance, quakes 5 km) are assumptions, not results from this table. An independent check (for example against a CelesTrak element set vs a later one) is still open.
