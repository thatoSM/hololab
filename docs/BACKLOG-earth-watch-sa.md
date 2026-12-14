# Backlog: "Earth Watch SA" link (satellite image analysis, Vaal Dam water quality)

**Status: idea only. Nothing here is built.** Written 2026-12-14 after checking current licences and limits (sources at the end). Numbers marked *secondary* came from forum posts or aggregator sites and must be confirmed on the provider's own page before relying on them.

## Goal
Let the HoloLab globe show an analysis layer produced by a separate, future "Earth Watch SA" project: for example estimated chlorophyll-a (an algae indicator) over the Vaal Dam, with the same rules as the rest of Earth Watch: free services only, every layer shows its data age and an estimated error, stale data greys out.

## Data sources and licences
| Source | What for | Licence / terms | Attribution to show |
|---|---|---|---|
| Copernicus Sentinel-2 (L2A surface reflectance, 10 to 20 m, revisit about 5 days) | Water colour, chlorophyll-a proxy, turbidity, lake extent | Free, full and open under the EU Copernicus Sentinel data legal notice: reproduction, distribution, public communication, and adaptation allowed. [1][2] | "Copernicus Sentinel data [year]"; for modified or derived data "Contains modified Copernicus Sentinel data [year]". [1] |
| NASA FIRMS (MODIS/VIIRS active fires, near real time) | Fire hotspots in the catchment (burn scars and runoff context). It does **not** measure water quality. | NASA supports full and open sharing. NASA asks that FIRMS data or imagery you distribute or derive from carry its acknowledgement text (wording has changed between versions: copy it from the Earthdata FIRMS page at build time). [3][4] | NASA's current FIRMS acknowledgement |
| Landsat 8/9 (optional) | Cross-check; in the one Vaal Dam study found, Landsat-8 chlorophyll-a retrieval fitted better than Sentinel-2 [6] | USGS/NASA open data (not researched here) | To be checked |

### Access routes, cheapest first
1. **AWS Earth Search (Element 84) STAC API + Sentinel-2 L2A cloud-optimised GeoTIFFs.** Endpoint `https://earth-search.aws.element84.com/v1`, collection `sentinel-2-l2a`; reported to need no authentication for reads. [5] Only the pixels of a small Vaal Dam window need to be read, so a scheduled GitHub Action can do it without downloading whole scenes. Not verified by me: anonymous access from outside AWS, and current terms. Test before planning around it.
2. **Copernicus Data Space Ecosystem (CDSE).** Official source. Free registration. *Secondary* figures for the free "general user" tier: about 10,000 Sentinel Hub requests and 10,000 processing units a month, 300 per minute; openEO about 4,000 credits a month. [7] Confirm on the official quotas page.
3. **NASA FIRMS API.** Free MAP_KEY. Standard limit 5,000 transactions per 10 minutes; a 7-day request counts as more than one. [8] Fits a once-a-day job easily.

## Proposed shape (when it is built)
- A scheduled GitHub Action (free) finds the latest low-cloud Sentinel-2 scene over the dam, masks cloud and land, computes a red/NIR band ratio, and writes a small PNG + JSON (date of the scene, cloud fraction, method, error note) to a data branch, exactly like the CelesTrak cache.
- The globe reads a manifest and drapes the PNG over the dam, using the same ribbon/texture code as the weather-image layer. The HUD shows scene date (data age is typically days, not minutes), cloud fraction and the stated error. A layer older than the revisit time plus cloud allowance greys out.
- The separate project owns the analysis and a link target; HoloLab only consumes its output. No shared server.

## Honest limits to design around
- **Chlorophyll-a only, not "water quality".** In a study of the Vaal Dam, a Sentinel-2 red/NIR ratio gave R² about 0.75 against laboratory chlorophyll-a, and none of the Sentinel-2 ratios correlated significantly with measured cyanobacteria. [6] So: show chlorophyll-a as an indicator with that error, and do not claim cyanobacteria or drinking-water safety.
- Existing operational service: CyanoLakes has produced near-real-time Vaal Dam chlorophyll-a maps from Sentinel data. [9] Check what it already offers before duplicating it; linking to it may be better than rebuilding it.
- Clouds: a 5-day revisit with cloud cover means gaps of a week or more are normal. Say so rather than interpolating.
- Calibration needs ground truth. Without lab samples (for example from the water utility) the error figure has to come from the published study, not from our own measurement. Never invent one.
- Wording for users: "estimated algae indicator from satellite colour", not a health or safety statement.

## Before anyone builds this (checklist)
1. Re-read the Copernicus legal notice and the FIRMS acknowledgement page and copy the exact current wording into the app credits.
2. Confirm free-tier numbers on the official CDSE quotas page and confirm anonymous Earth Search access from a GitHub runner.
3. Decide whether FIRMS is in scope at all (it explains catchment fires, not dam colour).
4. Find a ground-truth source for validation, and record the measured error in the README like the ISS accuracy log.
5. Check whether the CyanoLakes service has terms that allow linking or embedding.

## Sources (accessed 2026-12-14)
1. Sentinel Data Legal Notice, ESA: https://sentinel.esa.int/documents/247904/690755/Sentinel_Data_Legal_Notice
2. Copernicus Sentinel data licence (rev. 1): https://ads.atmosphere.copernicus.eu/licences/ec-sentinel
3. NASA Earthdata, FIRMS near-real-time page (acknowledgement text): https://www.earthdata.nasa.gov/learn/find-data/near-real-time/firms
4. Earth Engine FIRMS dataset entry (LANCE citation guidance for third parties): https://developers.google.com/earth-engine/datasets/catalog/FIRMS
5. Earth Search STAC root and usage notes: https://earth-search.aws.element84.com/v1 and https://serapeum-org.github.io/pyramids/main/examples/stac/stac-cloud-earth-search/
6. Monitoring eutrophication in the Vaal Dam / Sentinel-2 vs Landsat-8 chlorophyll-a: https://wiredspace.wits.ac.za/items/858ad8bf-424d-4a3c-a1da-51db68260d47 ; Malahlela et al. 2018, https://sajs.co.za/article/view/4841/7161
7. CDSE quotas (secondary: forum replies): https://forum.dataspace.copernicus.eu/t/insufficient-processing-units-or-requests-available-in-your-account-upgrade-account-or-acquire-additional-credits-code-access-insufficient-requests/1019 and https://documentation.dataspace.copernicus.eu/APIs/openEO/credit_usage.html
8. NASA FIRMS 2025 Q&A (5,000 transactions per 10 minutes): https://appliedsciences.nasa.gov/sites/default/files/2025-05/Part%203%20FIRMS%202025%20Q&A%20Session.docx.pdf
9. ESA success story, near-real-time chlorophyll-a (CyanoLakes): https://sentinel.esa.int/web/success-stories/-/near-real-time-monitoring-of-chlorophyll-a
