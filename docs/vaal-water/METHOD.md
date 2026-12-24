# Vaal water and load-shedding: method, fixed before looking at results

Written 24 December 2026, before any water-quality value was compared between periods.

Already seen while searching for earlier work: news reports of very high E. coli in the Rietspruit (2019 to 2021), and the one-line conclusion of a 2015 to 2024 Barrage study. None of these compares before and after load-shedding.

## Question

Did water quality in the Vaal Barrage and lower Rietspruit change when load-shedding ended?

## Claim being tested

Load-shedding stopped sewage pumps and treatment works. So water at sites receiving Emfuleni sewage got better after it ended, compared with a site upstream that receives none of it.

## Periods

| Period | Dates |
| --- | --- |
| Before (frequent load-shedding) | 1 April 2022 to 26 March 2024 |
| After (mostly none) | 27 March 2024 to 31 March 2026 |

Both cover two full years, so seasons match. The brief cuts in 2025 stay in "after"; rerun without those months as a check.

## Sites

- Affected: lower Rietspruit at Loch Vaal (station RV2 / DWS C2H005), and the Barrage below the Rietspruit mouth.
- Upstream comparison: Vaal River near Lethabo weir (DWS station VRB2, about -26.731, 27.992), above the Klip and Suikerbosrant confluences.

## Measurements

Ground samples decide the result.

- Main: E. coli, as log10 counts.
- Supporting: ammonium, phosphate, COD, dissolved oxygen, conductivity.
- Needed: at least 18 samples per site per period, same laboratory and method.

Satellite is supporting only: a red-band turbidity index (B4) and NDCI (B5 and B4, a chlorophyll proxy) on water pixels of the wide river. **Satellite data cannot measure sewage or E. coli and will not be reported as doing so.**

## Test

1. For each sampling month, take affected minus upstream (log10 E. coli).
2. Compare the median of those differences, after against before.
3. 95% interval by bootstrap, resampling 3-month blocks.

The claim is **supported** only if the difference falls by at least 0.3 (E. coli roughly halved against upstream) and the interval excludes zero.

## What would prove us wrong

Any one of these and we say the claim is not supported:

1. The fall is smaller than 0.3, or the interval includes zero.
2. Inside the "before" period, weeks with more load-shedding hours do not have higher E. coli than weeks with fewer (hours over the previous 7 days, after allowing for rain). This is the direct test of the mechanism.
3. A fake break date (27 March 2023, using only "before" data) gives a change as large as the real one.
4. Adding rainfall (previous 7 days) and river flow or dam release shrinks the change by more than half.
5. The upstream site changes as much as the affected sites.

## What even a positive result could not show

Pump-station repairs under Rand Water's intervention (from 2021), cable theft, and the very wet 2025 season changed over the same years. A positive result means "consistent with", not "caused by".

## Satellite usability rules

- River width: 100 m or more is usable for 20 m pixels; 60 to 100 m is marginal; under 60 m is unusable.
- A date is cloud-free for a stretch when at least 80% of its water pixels are not flagged as cloud, cloud shadow, cirrus, saturated or missing in the Sentinel-2 scene classification.
- Enough dates: at least 20 per year and at least 3 in every quarter.

## Go or no-go

- **Go (full study):** ground samples obtainable for both periods at an affected and an upstream site.
- **Go (satellite only, narrower question):** ground samples not obtainable, but the river passes the width and date rules. The question then drops sewage and asks only about turbidity and chlorophyll proxies.
- **No-go:** neither.
