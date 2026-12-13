#!/usr/bin/env bash
# Records and decodes Meteor-M LRPT passes unattended, then publishes the image to the globe.
# Run on the machine with the RTL-SDR attached (Linux/macOS/WSL). See docs/ground-station.md.
# NOT TESTED WITH REAL HARDWARE: the SatDump flags below come from its documentation, not from a real run.
set -euo pipefail
cd "$(dirname "$0")/.."

: "${SATDUMP_LIVE:=satdump live}"   # newer SatDump builds may need: "satdump legacy live". Check `satdump --help`.
: "${FREQ_MHZ:=137.9}"              # 137.9, 137.1 or 137.9125: check the schedule note / SatNOGS first
: "${SAMPLERATE:=1.024e6}"          # VERIFY against the SatDump pipelines page for your version
: "${GAIN:=40}"
: "${PIPELINE:=meteor_m2-x_lrpt}"   # use meteor_m2-x_lrpt_80k if the satellite is in 80 kbps mode
: "${OUT_ROOT:=$HOME/hololab-passes}"
: "${REPO_RAW:=https://raw.githubusercontent.com/thatoSM/hololab/data/gp}"
: "${PUBLISH:=1}"                   # set 0 to only record and decode

mkdir -p "$OUT_ROOT"
while true; do
  curl -fsS "$REPO_RAW/weather.json" -o "$OUT_ROOT/weather.json" || echo "warning: could not refresh element sets, using the last copy"
  npx tsx scripts/schedule-passes.ts "$OUT_ROOT/weather.json" 24 > "$OUT_ROOT/schedule.json"
  NEXT=$(node -e '
    const s = JSON.parse(require("fs").readFileSync(process.argv[1]));
    const p = s.passes.find((x) => x.losMs > Date.now() + 60000);
    if (p) console.log([p.norad, p.aosMs, p.losMs, p.maxElDeg, p.name.replace(/ /g,"_")].join(" "));
  ' "$OUT_ROOT/schedule.json")
  if [ -z "$NEXT" ]; then echo "no pass in the next 24 h, sleeping 1 h"; sleep 3600; continue; fi
  read -r NORAD AOS LOS EL NAME <<< "$NEXT"
  NOW=$(($(date +%s) * 1000))
  WAIT=$(( (AOS - NOW) / 1000 - 30 ))
  echo "next: $NAME (NORAD $NORAD) max elevation ${EL} deg, AOS $(date -u -d @$((AOS/1000)) +%FT%TZ 2>/dev/null || date -u -r $((AOS/1000)) +%FT%TZ)"
  [ "$WAIT" -gt 0 ] && sleep "$WAIT"
  OUT="$OUT_ROOT/$(date -u +%Y%m%dT%H%M%SZ)_$NAME"
  DUR=$(( (LOS - AOS) / 1000 + 60 ))
  $SATDUMP_LIVE "$PIPELINE" "$OUT" --source rtlsdr --samplerate "$SAMPLERATE" --frequency "${FREQ_MHZ}e6" --gain "$GAIN" --timeout "$DUR" || echo "satdump exited non-zero (a weak or missed pass is normal)"
  # Pick the largest PNG product: SatDump's exact product names vary by version, so we do not hard-code one.
  IMG=$(find "$OUT" -name '*.png' -printf '%s %p\n' 2>/dev/null | sort -rn | head -1 | cut -d' ' -f2- || true)
  if [ -z "$IMG" ]; then echo "no image decoded for this pass"; sleep 60; continue; fi
  echo "decoded: $IMG"
  if [ "$PUBLISH" = "1" ]; then
    ground-station/publish.sh "$IMG" "$NORAD" "$AOS" "$LOS" "$OUT_ROOT/weather.json" || echo "publish failed (check git credentials)"
  fi
  sleep 60
done
