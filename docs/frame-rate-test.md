# Frame-rate test (all Starlinks on)

Target: GTX 1660 SUPER (6 GB). Goal is 60 fps with the full Starlink layer on; performance mode is the fallback.

**Status: not measured on real hardware.** The build environment has no GPU. The only runs so far were on software rendering (SwiftShader), where the app measured about 17 fps and performance mode switched itself on, which proves the trigger works but says nothing about a 1660 SUPER. Please run the test below and record the numbers in the table at the end.

## What performance mode does

| Setting | Normal | Performance mode |
| --- | --- | --- |
| Starlink points drawn | all (about 9000) | 2500, thinned evenly |
| Satellite point size | 3.5 px | 2.1 px (selected object unchanged) |
| Frame rate | uncapped (display rate) | capped at 30 fps |
| Pixel ratio | up to 2 | 1 |
| Background stars | 2500 | 800 |
| Satellite position refresh | 4 per second | 1 per second |

It turns on automatically when fps stays under 30 for 5 one-second readings in a row (after a 4 s warm-up). It never turns itself off. If you untick it by hand, it will not switch itself on again this session. Starlink is still opt-in (off by default). Code: `src/earth/perf/`.

## How to run the test

1. Close other GPU-heavy apps (games, video, other browser tabs). Plug the monitor into the 1660 SUPER, not the motherboard.
2. Start the app (`npm run dev` or the deployed site) in Chrome or Edge, with hardware acceleration on (`chrome://gpu` should say "Hardware accelerated" for WebGL).
3. Wait for the globe to load, then tick **Starlink** in the Layers panel. Wait until it shows a count of about 9000.
4. Make sure **Performance mode** is unticked (untick it if it switched on, which itself is a result worth noting).
5. Leave the camera at the default Southern Africa view. Click **RUN 30 s FRAME TEST**. Do not touch the globe and keep the tab visible for 30 s.
6. Click **COPY RESULT** and paste it into the table below, or send it to me.
7. Repeat with **Performance mode** ticked, and once more after zooming right out so the whole globe is visible.

## How to read the result

- **Average** is the headline fps. 60 on a 60 Hz display is the target.
- **1% low** is the average of the slowest 1% of frames. If it is far below the average, the globe feels jerky even though the average looks fine.
- **stutters over 50 ms** counts frames that took longer than 50 ms (visible hitching). It should be close to 0.
- The corner **FPS** badge is live (one-second average). Green is 50 or more, amber 30 to 49, red under 30.

Pass: average 55 or more and 1% low 30 or more with all Starlinks on. Anything lower means leave performance mode on for that machine.

## What was measured here (not the 1660 SUPER)

| Date | Machine | GPU | Starlink drawn | Perf mode | Avg fps | 1% low | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| build env | 4-core cloud VM | SwiftShader (software) | 0 (feed blocked) | auto-on | 17.1 | 11.0 | trigger test only |
| | GTX 1660 SUPER | | | | | | to be filled in |

SGP4 for 8000 satellites costs a median 4.5 ms in the worker (`node scripts/bench-propagate.mjs 8000`), so the CPU side is not the expected bottleneck; GPU fill rate and the point shader are.
