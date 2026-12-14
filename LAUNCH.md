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

## Step 2. Deploy the website on Cloudflare Pages
1. Go to https://dash.cloudflare.com and sign up or log in.
2. Left menu **Workers & Pages** > **Create** > **Pages** tab > **Connect to Git**.
3. Authorise GitHub, pick **thatoSM/hololab**, click **Begin setup**.
4. Fill in:
   - Production branch: `main`
   - Framework preset: `None`
   - Build command: `npm run build`
   - Build output directory: `dist`
5. Open **Environment variables (advanced)** and add `NODE_VERSION` = `22` (the repo also has an `.nvmrc` saying 22).
6. Click **Save and Deploy**. The first build takes 1 to 3 minutes. You get a free address like `https://hololab.pages.dev`.

What Cloudflare picks up automatically: the `functions/` folder becomes the OpenSky proxy at `/api/opensky` (one shared, cached request for all visitors, which protects OpenSky's small free allowance). Every push to `main` redeploys.

## Step 3. Environment variables
None are required for Earth Watch itself. The optional talking guide needs one secret, see Step 3b. The only optional one is `VITE_GP_BASE`, for when you fork the repo or host the data files somewhere else. See `.env.example`. If you set it, add it in Cloudflare under **Settings > Variables and Secrets** for the Pages project and redeploy. It is public: never put secrets in a `VITE_` variable. Earth Watch itself uses no API keys.

For local development: `npm ci`, then `npm run dev`, open the address it prints.

## Step 3b. Turn on the talking guide (optional, free)
The guide uses Google's Gemini Live API. The browser never sees your key: a Cloudflare Function (`/api/live-token`) swaps it for a one-use, 10-minute token. You already have the key: it is the `GEMINI_API_KEY` StudyStash uses. Do not create a new one.

Note: HoloLab and StudyStash **share this key's free quota**. If the guide says the quota is used up, StudyStash may be using it, or the other way round. Live audio uses quota quickly, so keep an eye on it.

1. Open https://dashboard.render.com, open your StudyStash service, click **Environment** in the left menu, and copy the value of `GEMINI_API_KEY` (click the eye icon to reveal it, then the copy icon).
2. Open https://dash.cloudflare.com > **Workers & Pages** > your **hololab** project > **Settings** > **Variables and Secrets** > **Add**.
3. Type: **Secret**. Variable name: `GEMINI_API_KEY` (exactly this, no `VITE_`). Paste the value. Click **Deploy**.
4. Optional plain-text variables: `GEMINI_LIVE_VOICE` (default `Puck`; others: Charon, Kore, Fenrir, Aoede, Leda, Orus, Zephyr) and `GEMINI_LIVE_MODEL` (default `gemini-3.1-flash-live-preview`; Google renames preview models, so check https://ai.google.dev/gemini-api/docs/models if the guide stops working).
5. Redeploy once (Deployments > latest > **Retry deployment**) so the secret is picked up.
6. Optional, your own model: export an avatar as a GLB with ARKit blendshapes, name it `guide.glb`, put it in `public/avatar/`, commit and push. This file is optional: without it the guide shows its built-in stylised avatar labelled "AI guide". With it, the avatar is loaded from the file and the label switches to the likeness disclosure. Commit only the .glb, never face photos.
7. Test: open your site, click **TALK TO THE GUIDE**, allow the microphone, and speak. If you see "not set up on this site yet", the secret is missing or you did not redeploy.

## Step 4. Post-launch checks (5 minutes)
Open your `.pages.dev` address, hard-refresh (Ctrl+Shift+R), then check each line:

- [ ] The globe loads, you can drag to rotate and scroll to zoom, and the night side shows city lights.
- [ ] Top bar: **CelesTrak**, **OpenSky**, **USGS** chips are green. Hover a chip for its age.
- [ ] Left panel: "ISS & stations" shows a count and "updated X min ago" (not "no data"). If it says "cache job has not run yet", do Step 1.
- [ ] Click a satellite dot: right panel shows altitude, speed, data age, estimated error, and "Next visible pass".
- [ ] **Compare ISS to live** in the left panel returns a small number of km. Add the result to the README accuracy log with the date.
- [ ] Flights layer: aircraft appear over Southern Africa within a minute. If the OpenSky chip is red, open `/api/opensky` on your site. A JSON answer means the proxy works and OpenSky is just rate limiting; an error page means check the Pages build log for the Functions step.
- [ ] Drag the time slider: the day/night line moves. Press **LIVE** to return.
- [ ] On a phone: turn on **Low-data mode** and check it still runs.
- [ ] Satellite Inspector tab opens and parts can be clicked and exploded.
- [ ] Optional: **TALK TO THE GUIDE** (bottom-right) connects, the head's mouth moves when it talks, and talking over it stops it at once.
- [ ] Click **CREDITS** and confirm the source list shows.
- [ ] Optional: turn on "South African" satellites. These are found by name search and may be incomplete or empty; see README.
- [ ] Optional: turn on Starlink and watch the frame rate on your PC. Report it, because nobody has measured it on real hardware yet.

## Step 5. Housekeeping
- Within a week, check the "CelesTrak cache" run history is green every 3 hours (Actions tab). GitHub disables scheduled workflows after 60 days without repo activity, so commit something now and then.
- Run `scripts/compare-socrates.mjs` once (see README, "Close approaches") to validate close-approach results, and record it.
- Weather images (optional, needs hardware): see `docs/ground-station.md`. Until you publish a first image the "Weather images" layer shows "no pass published yet", which is normal.

## Free-tier limits to know about (verify on the providers' pages, they change)
- Cloudflare Pages: free builds and unlimited static bandwidth; Pages Functions count against the free Workers allowance (around 100,000 requests a day at time of writing). The OpenSky proxy caches for 5 minutes, so it uses very little.
- GitHub Actions: free for public repos. The cache job took about 75 seconds on its first run, 8 times a day.
- OpenSky anonymous: small daily credit budget, which is why polling is slow and shared.
- CelesTrak: do not fetch more often than every 2 hours; the job runs every 3.
