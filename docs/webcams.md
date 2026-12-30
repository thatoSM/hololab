# Public webcams layer (Windy Webcams API v3, free tier)

Turn on **Public webcams (Windy)** in the layer panel. Pick a city or zoom in. A numbered pin is a group of cameras (click to zoom in); a single pin opens Windy's player.

## Set up the key (once)
The key stays on the server (`functions/api/webcams.ts`). Without it the layer says it is not set up.

On the live site:
1. Open https://api.windy.com/keys, sign in (free), and create a key of type **Webcams API**. Copy it.
2. Open https://dash.cloudflare.com, then **Workers & Pages**, your **hololab-earth-watch** project, **Settings**, **Variables and Secrets**, **Add**.
3. Type **Secret**, name `WINDY_WEBCAMS_KEY`, paste the key, save.
4. **Deployments**, latest one, **Retry deployment**.

On a Windows PC (PowerShell), from the repo folder:
```powershell
npm ci
npm run build
$key = Read-Host "Paste your Windy Webcams key"
Set-Content -Path .dev.vars -Value "WINDY_WEBCAMS_KEY=$key" -Encoding ascii
npx wrangler pages dev dist
```
Then open the address it prints. `npm run dev` does not run the server function.

## Terms checked 2026-12-24
Sources: [terms of use](https://account.windy.com/agreements/windy-api-webcams-terms-of-use) (last updated 1 Sep 2023), [docs](https://api.windy.com/webcams/docs), [pricing](https://api.windy.com/webcams/pricing). No blocker for this use.

| Rule | How it is met |
|---|---|
| Visible "Webcams provided by windy.com - add new webcam" with both links | In the panel, the player and Credits |
| Free tier must not be only behind a paywall | The site has no paywall |
| Do not publish the key or give third parties API access | Key is a server secret; the proxy serves only this site |
| Free tier shows Windy's ads; blocking them ends access | Windy's player is embedded unmodified |
| Images link to windy.com; do not stretch them | Thumbnails are scaled down only and link to the camera page |
| Do not publish graphics showing webcam images | Keep webcam screenshots out of this repo and posts |
| No continuous scanning or heavy automated use | Only the area in view, after the camera settles |
| No identifying people | No detection, recording or storage of any image |

Image links expire after 10 minutes on the free tier (the pricing page says 15). The app refetches every 9 minutes, and again if an image fails to load. The offline cache skips this data.

## Honest limits
- Not yet run against the real Windy API: it needs your key. Tests use replies hand-made from Windy's documented schema.
- "live" is shown only when Windy offers a live player and the last image is under 10 minutes old. Anything else reads "last updated X ago".
- Zoomed out, Windy returns a thinned selection. Closest in, up to 50 cameras per area.
- The globe texture is coarse at city height, so pins are placed correctly but streets are not drawn.
