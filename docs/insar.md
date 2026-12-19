# InSAR ground-movement layer (Vaal / Sebokeng)

Opt-in layer "Ground movement (InSAR, 2017)", off by default. Shows how far the ground moved along the Sentinel-1 line of sight between two radar images, over a window of about 1.1° × 1.1° (Vaal Dam, Vereeniging, Sebokeng, southern Johannesburg).

## What was checked (2026-12-19)
| Source | Covers South Africa? | Licence | Verdict |
|---|---|---|---|
| Copernicus EGMS | **No.** Europe only (EU27, Iceland, Norway, UK). [land.copernicus.eu](https://land.copernicus.eu/en/products/european-ground-motion-service/egms-basic) | n/a | Not usable. |
| COMET LiCSAR (CEDA / JASMIN) | **Partly.** Exactly one frame contains Sebokeng and the Vaal Dam: `116A_11651_252525` (ascending track 116). Found by testing all 2,738 frame footprints in the archive. | UK Open Government Licence v3, citation and acknowledgement required. [CEDA record](https://catalogue.ceda.ac.uk/uuid/52cda2e0e6c04272ae15ac836c1e8493/) | Used. |

**Limits of what exists, stated plainly:**
- That frame has only **10 acquisitions, 11 Feb to 30 May 2017**, and 30 short-baseline interferograms. Nothing newer is processed. The layer is therefore **historical (about 9.5 years old)**, never current. The app flags it STALE and says so in the panel.
- LiCSAR publishes interferograms (and for some frames velocity maps), not a ground-motion time series for this frame, so there is no "mm per year" here. Do not read it as a subsidence rate.
- Only about 29% of the window is coherent. Vegetated, farmed and changed ground decorrelates and is left transparent.
- Error: roughly ±10 mm is a **rule of thumb** (atmospheric delay on a single pair), not measured here. Values are relative to the window median, not tied to GNSS. LOS mostly reflects vertical movement plus some east-west.
- Sign convention: positive = toward the satellite (LiCSBAS convention: mm = -phase × λ/4π, λ = 55.47 mm).

## Alternatives if a current layer is wanted
- Ask COMET to process this frame forward (LiCSAR on-demand, free for research use; needs an email request, not verified here).
- Process Sentinel-1 yourself (ASF HyP3, free NASA Earthdata login, on-demand InSAR jobs). Would give current pairs, at the cost of an account and a job per pair. Not tried.
- Commercial/regional services (e.g. SANSA-related products) were not researched; paid ones are out of scope.

## Offline
The file `public/insar/vaal.json` (131 KB) ships inside the app, so it loads with the app shell and works with Wi-Fi off. The app also keeps a browser copy (`localStorage`, key `hololab.insar.vaal.v1`) as a fallback. Nothing is stored beyond that: the build script reads about 30 MB over HTTP range requests and writes only the JSON. There is no large download or cache.

## Regenerate / change the pair
```
npm ci
NODE_USE_ENV_PROXY=1 npx tsx scripts/fetch-insar.ts public/insar/vaal.json --pair=20170412_20170530
```
(`NODE_USE_ENV_PROXY=1` only matters behind a proxy.) The pair must exist under `interferograms/` of the frame. The script refuses to write if under 20% of cells are coherent.

## For task 8 (LAUNCH.md / .env.example)
No env vars, keys or workflow are needed. For the PWA (task 1): precache or runtime-cache `/insar/vaal.json` with the app shell (it is a static file under `public/`).
