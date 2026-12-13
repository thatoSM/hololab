# Weather-satellite ground station (Meteor-M LRPT) for Sebokeng

Status: **code and docs only. Nothing here has been run with real radio hardware.** The scheduler, image publishing and globe overlay are tested on synthetic data; the SatDump command line is taken from its documentation and must be checked on your first real pass.

## 1. Which satellites still transmit? (checked 2026-12-13)
| Satellite | NORAD | Evidence | Confidence |
|---|---|---|---|
| Meteor-M N2-4 | 59051 | WMO OSCAR lists it operational (record updated 2026-01-23, end of life 2029+); SatNOGS lists LRPT transmitters at 137.1, 137.9 and 137.9125 MHz | Medium. No source I could reach proves LRPT is on today. |
| Meteor-M N2-3 | 57166 | SatNOGS lists it operational with LRPT transmitters | Low to medium. Early reports mention a possible LRPT antenna problem at some elevations. |
| Meteor-M N2-2 | n/a | Reported failed; omitted | n/a |

Operators have moved LRPT between 137.1 / 137.9 / 137.9125 MHz and between 72 and 80 kbps with little notice. **Before each session, look at the satellite's recent observations on SatNOGS (db.satnogs.org, search by NORAD number) and pick the frequency that people are actually receiving.** If neither satellite is transmitting, there is nothing to decode and the rest of this guide waits.

NOAA 15/18/19 (APT) are not included: they were decommissioned or are being retired, and I did not verify any as still transmitting.

## 2. Shopping list (cheapest route)
- RTL-SDR dongle: RTL-SDR Blog V3 or V4 (about US$30 to 40 from the manufacturer or Amazon). Any RTL2832U dongle works but the Blog units have a better clock and a bias-tee.
- Antenna: build a V-dipole (a few rand of wire and a connector), see below.
- About 3 to 5 m of coax with an SMA connector (the dongle kit's cable is fine to start).
- A laptop or Raspberry Pi 4 that can stay on. Free software: SatDump, Node 22 (for our scheduler).
- Optional later: a 137 MHz bandpass filter plus LNA (about US$30 to 50) if the signal is weak or you live near strong FM/pager transmitters.

## 3. Build the V-dipole
1. Two straight wires or telescopic elements, **about 52 cm each** (a quarter wavelength at 137.5 MHz is 54.5 cm in free space; published builds use 52 to 53.4 cm after trimming for the wire, so start at 53 cm and trim in 5 mm steps if you can measure). 
2. One element connects to the coax centre conductor, the other to the shield.
3. Spread the elements to **120 degrees** (a V) and mount them **horizontally**.
4. Point the V's axis **north to south** (polar-orbiting satellites pass along the north-south line; sourced for the northern hemisphere, applied here by inference).
5. Put it outdoors with an open sky. Walls and roofs cost a lot of signal. A fence post or broom handle is enough to start.

## 4. Software setup (Linux, macOS or WSL)
1. Install SatDump from its releases page (github.com/SatDump/SatDump) and check it sees the dongle: `satdump sdr_probe`.
2. Install Node 22 and run `npm ci` in this repository.
3. Make sure you can push to this repo from that machine (`git push` works), because images are published to a `passes` branch with your credentials.

## 5. First pass
1. `FREQ_MHZ=137.9 PUBLISH=0 ground-station/run-station.sh` records and decodes only. It fetches the cached element sets from the `data` branch (run the "CelesTrak cache" workflow once first), picks the next pass above 20 degrees using the same predictor as the app, waits, records, decodes.
2. If the pipeline name or live command differs on your SatDump version, set `PIPELINE=` or `SATDUMP_LIVE=` (newer builds may need `satdump legacy live`). The 80 kbps mode uses `meteor_m2-x_lrpt_80k`.
3. Open the output folder (`~/hololab-passes/<date>_<satellite>/`). If you see a PNG with Earth in it, set `PUBLISH=1` and run again.
4. Open the app: the image appears on the globe along the pass track (layer "Weather images").

## 6. Known gaps and what to check
- **Georeferencing is approximate.** The image is draped on a strip along the sub-satellite ground track, 2800 km wide, without map projection. It will not line up with coastlines exactly. Image orientation (flip flags `flipU`/`flipV` in `passes/index.json`) is a guess and must be set from a real pass.
- SatDump product file names are version-dependent, so the script publishes the largest PNG it finds. You may prefer a specific composite; edit the `IMG=` line.
- SatDump flags (`--source rtlsdr --samplerate --frequency --gain --timeout`) and the 1.024e6 sample rate are unverified on real hardware.
- Receiving is passive. Rules differ by country; receive-only use of weather-satellite broadcasts is normally unrestricted, but check local regulations.
- Passes below about 20 degrees are skipped; lower the value in `ground-station/satellites.json` once your antenna is proven.
