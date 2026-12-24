# Vaal water and load-shedding: go or no-go (24 December 2026)

**NO-GO for now.** The sewage question needs river samples from 2022 to 2026, and we do not have them. Rand Water has them and shares on permission. If it says yes, this becomes a GO.

## Proven (checked here)

**River width and cloud-free dates** (`scripts/vaal-water/scan.ts`, full numbers in `scan.json`)

| Stretch | Width (median) | Cloud-free dates per year, 2018 to 2026 | Verdict |
| --- | --- | --- | --- |
| Lower Rietspruit | about 9 m of stray pixels | not meaningful | Unusable |
| Loch Vaal (Rietspruit mouth) | 234 m | 84 to 105 | Usable |
| Barrage below it | 231 m | 83 to 109 | Usable |
| Upstream: Vaal at Lethabo weir (chosen comparison) | 109 m | 43 to 56 | Usable, narrowest |

- Every quarter of every year had at least 6 clear dates on the three usable stretches.
- 2 of 1,868 scenes failed to load. Why Lethabo has fewer clear dates is not known.

**Ground samples**
- DWS public station files are dated October 2019; the newest sample seen in them is March 2019. Newer data is by request.
- Rand Water quarterly Barrage reports from 2023 to 2026 are listed on [reservoir.org.za](https://reservoir.org.za/barrage-reservoir-forum/), but the links are switched off. I did not get around that.
- A [2015 to 2024 Barrage study](https://link.springer.com/article/10.1007/s42452-026-10138-6) used Rand Water data, "available upon request and with the permission of RandWater".

## Earlier studies

- I found **no before-and-after study of load-shedding and river water quality** here. That is a search result, not proof that none exists.
- The 2015 to 2024 study above is the closest. The publisher's site was down, so I have not read it in full. Read it before going further.
- Sentinel-2 chlorophyll and turbidity work exists for [Vaal Dam](https://www.mdpi.com/2073-4441/16/5/764), not for this question.

## Free sources

| What | Source | Licence or terms |
| --- | --- | --- |
| Satellite | Sentinel-2 L2A ([AWS open data](https://registry.opendata.aws/sentinel-2-l2a-cogs/)) | Copernicus free and open, credit required |
| Water mask | ESA WorldCover 2021 | CC BY 4.0 |
| Load-shedding, hourly | [Eskom data portal](https://www.eskom.co.za/dataportal/) | No open licence found |
| Load-shedding, stages to 2023 | [University of Pretoria, Tshwane](https://researchdata.up.ac.za/articles/dataset/Historical_load_shedding_data_for_the_City_of_Tshwane_2015_to_2023/27980558) | Licence not confirmed |
| Rainfall | [CHIRPS](https://developers.google.com/earth-engine/datasets/catalog/UCSB-CHG_CHIRPS_DAILY) | Public domain |
| Rainfall and temperature | [Open-Meteo](https://open-meteo.com/en/terms) | CC BY 4.0 data, free API is non-commercial |
| River samples, old | [DWS station files](https://www.dws.gov.za/iwqs/wms/data/WMA08_reg_WMS_nobor.htm) | Free, no licence statement seen |
| River samples, 2022 on | Rand Water | Permission needed |

The Copernicus and WorldCover terms are from general knowledge, not re-read today.

## Guesses and limits

- Satellite can at best show turbidity and a chlorophyll proxy. **It cannot measure sewage or E. coli.**
- Even with samples, pump repairs since 2021 and the wet 2025 season may make cause impossible to separate. This is my judgement.
- The method and what would prove us wrong are in [METHOD.md](METHOD.md), committed before these numbers were produced.

## Next step: ask Rand Water

Send to PAIA@randwater.co.za (copy customerservice@randwater.co.za):

> Subject: Request for Vaal Barrage water quality data, 2022 to 2026
>
> I am doing a small non-commercial study of the Vaal Barrage. Please may I have, for April 2022 to March 2026, the sample results (date, station, E. coli, ammonium, phosphate, COD, dissolved oxygen, conductivity, pH) for the Rietspruit at Loch Vaal (RV2), the Barrage downstream of it, and the Vaal near Lethabo weir. Please tell me the conditions of use and whether I may publish summaries. If this needs a formal PAIA form, please send it.

An email is not a formal PAIA request; if they insist on the form there may be a fee (not checked).
