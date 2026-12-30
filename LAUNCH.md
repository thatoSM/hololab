# Launching HoloLab Earth Watch (first-timer guide, all free tiers)

You need: a GitHub account (you have one: this repo), and a free Cloudflare account. No credit card is needed for anything below. Total time: about 20 minutes plus waiting for the first data job.

Do the steps in this order. Step 1 (data) takes the longest, so start it first.

## Step 1. Run the satellite data job once (GitHub Actions)
The app reads satellite element sets from a branch called `data`. That branch does not exist until the job runs once. After that it refreshes itself every 3 hours.

1. Open https://github.com/thatoSM/hololab/actions
2. In the left list click **CelesTrak cache**.
3. Click the grey **Run workflow** button (right side), leave branch as `main`, click the green **Run workflow**.
4. Wait. It fetches CelesTrak politely (a few seconds between requests) and then screens close approaches, so expect about 1 to 3 minutes (the first real run took about 75 seconds). Click the run to watch it. A green tick means done.
5. Check the result: open https://github.com/thatoSM/hololab/tree/data . You should see `gp/` (files such as `stations.json`, `starlink.json`) and `conjunctions.json`.

If the run is red:
- "Permission denied" or "403" on the Publish step: go to the repo **Settings > Actions > General > Workflow permissions**, choose **Read and write permissions**, Save, and run again.
- A CelesTrak error for one group: that group is skipped and keeps its old file. If *every* group fails the run fails. Wait an hour and run again (CelesTrak blocks repeated requests, so do not spam the button).

## Step 2. Deploy the website on Cloudflare Workers
1. Go to https://dash.cloudflare.com and sign up or log in.
2. Left menu **Workers & Pages** > **Create application** > **From Git repository** > **Continue with GitHub**.
3. Authorise GitHub and pick **thatoSM/hololab**.
4. Fill in:
   - Project name: `hololab-earth-watch` (it must match `name` in `wrangler.toml`)
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
5. Deploy. The first build takes 1 to 3 minutes. You get a free address that ends in `.workers.dev`, not `.pages.dev`. Copy it from the project's page.

`wrangler.toml` does the rest: the files in `dist/` are served as the site, and `worker/index.ts` answers `/api/*` with the handlers in `functions/` (the OpenSky proxy keeps one shared, cached request for all visitors, which protects OpenSky's small free allowance). Every push to `main` redeploys. Node 22 comes from `.nvmrc`.

## Step 3. Environment variables
None are required for Earth Watch itself, and none are needed for the offline app, performance mode, splat viewer, Motion Lab, InSAR layer or KiwiSDR panel. The optional talking guide needs one secret, see Step 3b. The only other optional one is `VITE_GP_BASE`, for when you fork the repo or host the data files somewhere else. `.env.example` lists every variable the code actually reads (`VITE_GP_BASE`, `GEMINI_API_KEY`, `GEMINI_LIVE_MODEL`, `GEMINI_LIVE_VOICE`, `GEMINI_API_VERSION`). See `.env.example`. If you set it, add it in Cloudflare under **Settings > Build > Variables and secrets** (it is read while building) and redeploy. It is public: never put secrets in a `VITE_` variable. Earth Watch itself uses no API keys.

For local development: `npm ci`, then `npm run dev`, open the address it prints.

## Step 3b. Turn on the talking guide (optional, free)
The guide uses Google's Gemini Live API. The browser never sees your key: the Worker (`/api/live-token`) swaps it for a one-use, 10-minute token. You already have the key: it is the `GEMINI_API_KEY` StudyStash uses. Do not create a new one.

Note: HoloLab and StudyStash **share this key's free quota**. If the guide says the quota is used up, StudyStash may be using it, or the other way round. Live audio uses quota quickly, so keep an eye on it.

1. Open https://dashboard.render.com, open your StudyStash service, click **Environment** in the left menu, and copy the value of `GEMINI_API_KEY` (click the eye icon to reveal it, then the copy icon).
2. Open https://dash.cloudflare.com > **Workers & Pages** > your **hololab-earth-watch** Worker > **Settings** > **Variables and Secrets** > **Add**.
3. Type: **Secret**. Variable name: `GEMINI_API_KEY` (exactly this, no `VITE_`). Paste the value. Click **Deploy**.
4. Optional variables, also added as type **Secret** (a deploy removes plain-text ones set in the dashboard): `GEMINI_API_VERSION` (default `v1beta`), `GEMINI_LIVE_VOICE` (default `Puck`; others: Charon, Kore, Fenrir, Aoede, Leda, Orus, Zephyr) and `GEMINI_LIVE_MODEL` (default `gemini-3.1-flash-live-preview`; Google renames preview models, so check https://ai.google.dev/gemini-api/docs/models if the guide stops working).
5. Redeploy once only if the guide still says it is not set up (**Deployments** tab, then push any commit or retry the latest build).
6. Optional, your own model: export an avatar as a GLB with ARKit blendshapes, name it `guide.glb`, put it in `public/avatar/`, commit and push. This file is optional: without it the guide shows its built-in stylised avatar labelled "AI guide". With it, the avatar is loaded from the file and the label switches to the likeness disclosure. Commit only the .glb, never face photos.
   The guide is online-only. With no internet it shows a text "offline" message, and without `guide.glb` or the key the built-in head still shows.
7. Test: open your site, click **TALK TO THE GUIDE**, allow the microphone, and speak. If you see "not set up on this site yet", the secret is missing or you did not redeploy.

## Step 4. Post-launch checks (5 minutes)
Open your `.workers.dev` address, hard-refresh (Ctrl+Shift+R), then check each line:

- [ ] The globe loads, you can drag to rotate and scroll to zoom, and the night side shows city lights.
- [ ] Top bar: **CelesTrak**, **OpenSky**, **USGS** chips are green. Hover a chip for its age.
- [ ] Left panel: "ISS & stations" shows a count and "updated X min ago" (not "no data"). If it says "cache job has not run yet", do Step 1.
- [ ] Click a satellite dot: right panel shows altitude, speed, data age, estimated error, and "Next visible pass".
- [ ] **Compare ISS to live** in the left panel returns a small number of km. Add the result to the README accuracy log with the date.
- [ ] Flights layer: aircraft appear over Southern Africa within a minute. If the OpenSky chip is red, open `/api/opensky` on your site. A JSON answer means the proxy works and OpenSky is just rate limiting; an error page means check the Worker's **Logs**.
- [ ] Drag the time slider: the day/night line moves. Press **LIVE** to return.
- [ ] On a phone: turn on **Low-data mode** and check it still runs.
- [ ] Satellite Inspector tab opens and parts can be clicked and exploded.
- [ ] Optional: **TALK TO THE GUIDE** (bottom-right) connects, the head's mouth moves when it talks, and talking over it stops it at once.
- [ ] Click **CREDITS** and confirm the source list shows.
- [ ] Optional: turn on "South African" satellites. These are found by name search and may be incomplete or empty; see README.
- [ ] Optional: turn on Starlink and watch the frame rate on your PC. Report it, because nobody has measured it on real hardware yet.

## Step 4b. What ships with the app (nothing to download)
These files are in the repo and deploy with the site. Total about 1.6 MB, no data download, no extra services, no keys:
- `public/splats/hololab-satellite.splat` (1.4 MB): sample for the **SPLAT VIEWER** tab (opt-in, GPU-capped; see `docs/splat-viewer.md`).
- `public/magnify/` (about 35 KB): **MOTION LAB** sample, a synthetic clip (CC0). Regenerating it is optional (`docs/motion-magnification.md`). If you do, `.venv-magnify` (about 100 MB) and `magnify-data/` are safe to delete afterwards.
- `public/insar/vaal.json` (131 KB): **InSAR** layer for the Vaal. Historical data from 2017, so the layer is labelled STALE on purpose. See `docs/insar.md`.
- **KIWISDR** panel: links only, online only, nothing is fetched by the app. The receiver list is a hand-made snapshot (`docs/kiwisdr.md`).

## Step 4c. Install and offline test (PWA)
The service worker only runs in a built or deployed site, never under `npm run dev`. It also caches the files above. Test it locally or on the `.workers.dev` address:
1. Open the site once while online and wait about 10 seconds. Optionally tick Starlink and open the SPLAT VIEWER, MOTION LAB and InSAR once, so their data is stored too.
2. In Chrome or Edge click **INSTALL APP** (or the install icon in the address bar).
3. Turn Wi-Fi off (or in DevTools, Network tab, tick Offline), then reload. The globe should still open, satellites should still move, and an amber badge should read "offline, data from <time>".
4. Turn Wi-Fi on again.
If you add a new data host later, put it in `DATA_HOSTS` in `public/sw.js`. Headers for the service worker and manifest are in `public/_headers` (Cloudflare reads it automatically).

## Step 4d. Frame-rate test (GTX 1660 SUPER)
Performance mode (fewer Starlinks, smaller points, 30 fps cap) switches on by itself if fps stays under 30. To measure your PC, follow [docs/frame-rate-test.md](docs/frame-rate-test.md): tick Starlink, click **RUN 30 s FRAME TEST**, **COPY RESULT**, and send me the numbers. Real GPU numbers have never been measured.

## Step 5. Housekeeping
- Within a week, check the "CelesTrak cache" run history is green every 3 hours (Actions tab). GitHub disables scheduled workflows after 60 days without repo activity, so commit something now and then.
- Run `scripts/compare-socrates.mjs` once (see README, "Close approaches") to validate close-approach results, and record it.
- Weather images (optional, needs hardware): see `docs/ground-station.md`. Until you publish a first image the "Weather images" layer shows "no pass published yet", which is normal.

## Free-tier limits to know about (verify on the providers' pages, they change)
- Cloudflare Workers: requests for static files are free and unlimited; `/api/*` requests count against the free Workers allowance (around 100,000 requests a day at time of writing). Free builds are limited per month. The OpenSky proxy caches for 5 minutes, so it uses very little.
- GitHub Actions: free for public repos. The cache job took about 75 seconds on its first run, 8 times a day.
- OpenSky anonymous: small daily credit budget, which is why polling is slow and shared.
- CelesTrak: do not fetch more often than every 2 hours; the job runs every 3.
